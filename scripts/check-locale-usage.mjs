#!/usr/bin/env node
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

/**
 * 语言包 key 引用校验。
 *
 * 页面语言包按目录合并、模板 overlay 又只覆盖 `index.vue` 不覆盖 `langs/`：
 * 基座改一个 key 名后，overlay 仍可能引用旧 key，而产物里只会渲染出裸 key
 * 字面量（`exception.backLogin`），typecheck / e2e / products 门禁都看不见。
 *
 * 这里做两件事：
 *   1. 收集基座 + 各模板 overlay 的全部 `langs/*.ts` key，按语言分别求并集；
 *   2. 扫描 `$t('literal') / $te('literal')`，报告任一侧缺失的引用。
 *
 * 只处理字面量 key；动态拼接的 key（变量）无法静态校验，直接跳过。
 */

const REPO_ROOT = fileURLToPath(new URL('../', import.meta.url));
const LANGUAGE_FILES = new Set(['zh-CN.ts', 'en-US.ts']);

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path)));
    else files.push(path);
  }
  return files;
}

/** 把 `a: { b: 'x' }` 形式的语言包摊平成 `a.b`。 */
function flattenLocaleKeys(source) {
  const keys = new Set();
  const stack = [];
  for (const rawLine of source.split('\n')) {
    const line = rawLine.trim();
    if (!line.trim() || line.trim().startsWith('//')) continue;

    const open = line.match(/^(\w+): \{$/u);
    if (open) {
      stack.push(open[1]);
      continue;
    }
    // oxfmt 会把短对象压成单行（`breadcrumb: { label: 'X', middle: 'Y' },`）。
    const inline = line.match(/^(\w+): \{(.*)\},?$/u);
    if (inline) {
      for (const leaf of inline[2].matchAll(/(\w+):/gu)) {
        keys.add([...stack, inline[1], leaf[1]].join('.'));
      }
      continue;
    }
    if (line.trim() === '},' || line.trim() === '}') {
      stack.pop();
      continue;
    }
    const leaf = line.match(/^(\w+):/u);
    if (leaf) keys.add([...stack, leaf[1]].join('.'));
  }
  return keys;
}

async function collectLocaleKeys() {
  const files = (await walk(REPO_ROOT)).filter(
    (file) =>
      LANGUAGE_FILES.has(file.split('/').pop()) &&
      (file.includes('/langs/') ||
        file.includes(`${join(REPO_ROOT, 'src/locales/langs')}`)),
  );
  const byLanguage = { 'en-US': new Set(), 'zh-CN': new Set() };
  for (const file of files) {
    const language = file.split('/').pop().replace('.ts', '');
    const keys = flattenLocaleKeys(await readFile(file, 'utf8'));
    for (const key of keys) byLanguage[language].add(key);
  }
  return { byLanguage, files };
}

/**
 * 生成期由 manifest `replacements` 注入的语言 key。
 *
 * 这些 key 只在生成后的产物里存在（例如 `route.demo`、`common.save`），
 * 模板 overlay 引用它们是正常的；按 key 末段匹配即可（replacements 片段里
 * 没有完整命名空间上下文）。
 */
async function collectGeneratedKeySegments() {
  const manifest = JSON.parse(
    await readFile(join(REPO_ROOT, 'templates/minimal/manifest.json'), 'utf8'),
  );
  const segments = new Set();
  for (const replacement of manifest.replacements ?? []) {
    for (const match of String(replacement.with ?? '').matchAll(
      /(\w+): ['"{`]/gu,
    )) {
      segments.add(match[1]);
    }
  }
  return segments;
}

async function collectUsages() {
  const files = (await walk(join(REPO_ROOT, 'src')))
    .concat(await walk(join(REPO_ROOT, 'templates')))
    .filter((file) => file.endsWith('.vue') || file.endsWith('.ts'));
  const usages = [];
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    const pattern = /\$t(?:e)?\(\s*'([^']+)'/gu;
    for (const match of source.matchAll(pattern)) {
      usages.push({ file: relative(REPO_ROOT, file), key: match[1] });
    }
  }
  return usages;
}

async function main() {
  const { byLanguage, files } = await collectLocaleKeys();
  if (byLanguage['zh-CN'].size === 0 || byLanguage['en-US'].size === 0) {
    console.error('✖ 没有读到基座语言包，key 校验无法进行');
    process.exitCode = 1;
    return;
  }

  const usages = await collectUsages();
  const generatedSegments = await collectGeneratedKeySegments();
  const missing = new Map();
  for (const { file, key } of usages) {
    // 生成期注入的 key（`route.demo` 等）在仓库基座里本来就不存在：跳过。
    if (generatedSegments.has(key.split('.').pop())) continue;
    const absent = [];
    if (!byLanguage['zh-CN'].has(key)) absent.push('zh-CN');
    if (!byLanguage['en-US'].has(key)) absent.push('en-US');
    if (absent.length === 0) continue;
    const label = `${key}（缺 ${absent.join(' / ')}）`;
    const existing = missing.get(label) ?? new Set();
    existing.add(file);
    missing.set(label, existing);
  }

  // 语言包两侧 key 数量应完全一致；差异通常是「只加了一侧」。
  const zhOnly = [...byLanguage['zh-CN']].filter(
    (key) => !byLanguage['en-US'].has(key),
  );
  const enOnly = [...byLanguage['en-US']].filter(
    (key) => !byLanguage['zh-CN'].has(key),
  );
  if (zhOnly.length > 0 || enOnly.length > 0) {
    console.error(
      `✖ 中英语言包 key 不对齐：zh 独有 ${zhOnly.length} 个，en 独有 ${enOnly.length} 个`,
    );
    for (const key of zhOnly.slice(0, 10)) console.error(`  - zh 独有：${key}`);
    for (const key of enOnly.slice(0, 10)) console.error(`  - en 独有：${key}`);
    process.exitCode = 1;
    return;
  }

  if (missing.size > 0) {
    console.error(`✖ 发现 ${missing.size} 个缺失或未对齐的语言 key：`);
    for (const [label, files] of [...missing].toSorted(([a], [b]) =>
      a.localeCompare(b),
    )) {
      console.error(
        `  - ${label}：${[...files].toSorted((a, b) => a.localeCompare(b)).join(', ')}`,
      );
    }
    process.exitCode = 1;
    return;
  }

  console.log(
    `✔ 语言 key 引用一致（${files.length} 个语言包文件，zh ${byLanguage['zh-CN'].size} / en ${byLanguage['en-US'].size} 个 key，${usages.length} 处引用）`,
  );
}

await main();
