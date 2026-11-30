#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 模板与生成器的依赖一致性门禁。
 *
 * 这里守护的是三类"静默失效"——它们都不会让 typecheck / test 变红，只会在发布之后
 * 或者用户生成项目时才炸：
 *
 * 1. 包内 lockfile 与根 lockfile 不同步。npm 打包会剔除所有 lockfile，所以 `prepack`
 *    把根 lockfile 复制进 `scripts/create/`。复制过一次就忘了再复制，产物第一次
 *    `pnpm install` 就会把 `^` 依赖解析到最新（历史上就这样把 oxlint 从 1.68 升到
 *    1.95，新规则直接把模板判红）。
 * 2. 模板里 import 了某个 UI 库，但对应 manifest 没声明依赖。产物 `pnpm install`
 *    之后立刻 `Cannot find module`。反向也要查：manifest 声明了却没人 import，
 *    说明依赖清单在漂移。
 * 3. `templates/minimal` 的 `remove` / `replacements` 指向的文件或文本已不存在。
 *    生成器只做字面替换、不做断言，改完仓库代码后这些条目会静默变成空操作，
 *    产物于是留着本该被剪掉的页面、或者缺一条语言 key。
 * 4. `create-qin-admin` 对模板包的依赖范围装不上模板包的当前版本。两个包的版本号
 *    不需要一致（CLI 只有入口脚本变了才发），但发布顺序会坑人：模板 1.0.4 还没发
 *    就先发依赖 `^1.0.4` 的 CLI，`npx create-qin-admin` 会在 registry 上解析失败。
 *
 * 只读、零依赖：版本区间用正则比较，不引入 semver。
 */

const REPO_ROOT = fileURLToPath(new URL('../', import.meta.url));
const TEMPLATES_ROOT = join(REPO_ROOT, 'templates');
const ROOT_LOCKFILE = join(REPO_ROOT, 'pnpm-lock.yaml');
const PACKAGED_LOCKFILE = join(REPO_ROOT, 'scripts/create/pnpm-lock.yaml');
const MINIMAL_MANIFEST = join(TEMPLATES_ROOT, 'minimal/manifest.json');
const CLI_PACKAGE = join(REPO_ROOT, 'packages/create-qin-admin/package.json');
const CLI_ENTRY = join(REPO_ROOT, 'packages/create-qin-admin/index.mjs');
/** CLI 转发给模板包的那个入口：模板包必须带着它，否则 CLI 装上也跑不起来。 */
const GENERATOR_ENTRY = 'scripts/create/index.mjs';

/** 运行时产物目录：生成器执行时本来就可能不存在，缺失不算错误。 */
const OPTIONAL_REMOVE_ENTRIES = new Set([
  'coverage',
  'dist',
  'node_modules',
  'output',
  'playwright-report',
  'test-results',
  'visual',
]);

/** 不来自 npm 的模块说明符视图：相对路径、别名、Node 内置。 */
const RELATIVE_PREFIXES = ['.', '/', '@/'];
const BUILTIN_PATTERN = /^node:/u;

// `from '<spec>'` 覆盖默认导入、具名导入、type 导入与 re-export；
// 另外单独匹配副作用导入 `import '<spec>'`。不试图解析整条语句——
// 具名导入里带花括号和逗号，用"语句形态"匹配容易漏。
const FROM_PATTERN = /\bfrom\s*['"]([^'"]+)['"]/gu;
const SIDE_EFFECT_IMPORT_PATTERN = /\bimport\s*['"]([^'"]+)['"]/gu;
const SOURCE_FILE_PATTERN = /\.(?:[cm]?[jt]sx?|vue)$/u;

const problems = [];

function fail(scope, message) {
  problems.push(`${scope}：${message}`);
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

/** 递归列出模板目录下所有源码文件（跳过 node_modules 之类的本地缓存）。 */
async function listSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (
      entry.name === 'node_modules' ||
      entry.name === 'dist' ||
      entry.name === '.tmp'
    ) {
      continue;
    }
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listSourceFiles(absolute)));
    } else if (SOURCE_FILE_PATTERN.test(entry.name)) {
      files.push(absolute);
    }
  }
  return files;
}

/** 把模块说明符归一到"包名"（`@scope/name/deep` → `@scope/name`）。 */
function packageNameOf(specifier) {
  const segments = specifier.split('/');
  return specifier.startsWith('@')
    ? segments.slice(0, 2).join('/')
    : segments[0];
}

function isExternalSpecifier(specifier) {
  if (!specifier) return false;
  if (RELATIVE_PREFIXES.some((prefix) => specifier.startsWith(prefix))) {
    return false;
  }
  return !BUILTIN_PATTERN.test(specifier);
}

async function collectImports(directory) {
  const found = new Map();
  for (const file of await listSourceFiles(directory)) {
    const content = await readFile(file, 'utf8');
    for (const pattern of [FROM_PATTERN, SIDE_EFFECT_IMPORT_PATTERN]) {
      pattern.lastIndex = 0;
      for (const match of content.matchAll(pattern)) {
        const specifier = match[1];
        if (!isExternalSpecifier(specifier)) continue;
        const name = packageNameOf(specifier);
        if (!found.has(name)) found.set(name, new Set());
        found.get(name).add(relative(REPO_ROOT, file));
      }
    }
  }
  return found;
}

/** 合并 manifest 的 extends 链依赖；返回注入到产物的依赖版本表。 */
async function resolveInjectedDependencies(manifestPath) {
  const injected = new Map();
  let current = manifestPath;
  const seen = new Set();
  while (current && !seen.has(current)) {
    seen.add(current);
    if (!existsSync(current)) return injected;
    const manifest = await readJson(current);
    for (const [name, range] of Object.entries(
      manifest.packageJsonPatch?.dependencies ?? {},
    )) {
      if (!injected.has(name)) injected.set(name, range);
    }
    const parent = manifest.extends;
    current = parent
      ? join(join(current, '..', '..', parent), 'manifest.json')
      : '';
  }
  return injected;
}

/** 断言 1：包内 lockfile 与根 lockfile 必须逐字节一致。 */
async function checkLockfile() {
  if (!existsSync(PACKAGED_LOCKFILE)) {
    fail(
      'lockfile',
      `缺少 ${relative(REPO_ROOT, PACKAGED_LOCKFILE)}，请先执行 \`pnpm run prepack\``,
    );
    return;
  }
  const [root, packaged] = await Promise.all([
    readFile(ROOT_LOCKFILE, 'utf8'),
    readFile(PACKAGED_LOCKFILE, 'utf8'),
  ]);
  if (root !== packaged) {
    fail(
      'lockfile',
      `包内副本与根 pnpm-lock.yaml 不一致，请重新执行 \`pnpm run prepack\``,
    );
  }
}

/** 断言 2/3：模板 import 的包必须在依赖清单里，且清单里的包必须真的被 import。 */
async function checkTemplateDependencies(rootPackageJson) {
  const rootDependencies = new Set([
    ...Object.keys(rootPackageJson.dependencies ?? {}),
    ...Object.keys(rootPackageJson.devDependencies ?? {}),
  ]);

  const templateDirectories = [];
  for (const entry of await readdir(TEMPLATES_ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (entry.name === 'api') {
      for (const apiEntry of await readdir(join(TEMPLATES_ROOT, 'api'), {
        withFileTypes: true,
      })) {
        if (apiEntry.isDirectory()) {
          templateDirectories.push(join(TEMPLATES_ROOT, 'api', apiEntry.name));
        }
      }
      continue;
    }
    templateDirectories.push(join(TEMPLATES_ROOT, entry.name));
  }

  for (const directory of templateDirectories) {
    const name = relative(TEMPLATES_ROOT, directory);
    const manifestPath = join(directory, 'manifest.json');
    const injected = await resolveInjectedDependencies(manifestPath);
    const allowed = new Set([...rootDependencies, ...injected.keys()]);
    const imports = await collectImports(directory);
    const used = new Set(imports.keys());

    for (const [packageName, files] of imports) {
      if (allowed.has(packageName)) continue;
      fail(
        `templates/${name}`,
        `import 了未声明的依赖 ${packageName}（${[...files].slice(0, 2).join('、')}）`,
      );
    }

    // 只校验本层 manifest 自己注入的包：extends 链上层的依赖由上层目录负责。
    if (existsSync(manifestPath)) {
      const manifest = await readJson(manifestPath);
      for (const packageName of Object.keys(
        manifest.packageJsonPatch?.dependencies ?? {},
      )) {
        if (!used.has(packageName)) {
          fail(
            `templates/${name}`,
            `manifest 声明了依赖 ${packageName}，但模板里没有任何 import`,
          );
        }
      }
      if (manifest.ui && manifest.ui !== name) {
        fail(
          `templates/${name}`,
          `manifest.ui 是 ${manifest.ui}，与目录名不一致`,
        );
      }
    }
  }
}

/** 断言 4/5：minimal 的 remove 与 replacements 仍然有效。 */
async function checkMinimalManifest() {
  const manifest = await readJson(MINIMAL_MANIFEST);

  for (const entry of manifest.remove ?? []) {
    const absolute = join(REPO_ROOT, entry);
    if (existsSync(absolute) || OPTIONAL_REMOVE_ENTRIES.has(entry)) continue;
    fail('templates/minimal', `remove 条目已不存在：${entry}`);
  }

  // replacements 按顺序叠加：后一条可能依赖前一条刚插入的文本，
  // 所以不能对原始文件单独判断，必须模拟生成器的 apply 过程。
  const virtual = new Map();
  const replacements = manifest.replacements ?? [];
  for (const [index, replacement] of replacements.entries()) {
    const key = replacement.file;
    if (!virtual.has(key)) {
      const absolute = join(REPO_ROOT, key);
      virtual.set(
        key,
        existsSync(absolute) ? await readFile(absolute, 'utf8') : '',
      );
    }
    const content = virtual.get(key);
    if (!content.includes(replacement.exact)) {
      fail(
        'templates/minimal',
        `replacements[${index}] 在 ${key} 找不到目标文本：${JSON.stringify(
          replacement.exact.slice(0, 60),
        )}`,
      );
      continue;
    }
    virtual.set(key, content.replace(replacement.exact, replacement.with));
  }
}

/**
 * 断言 6：根 package.json 与进包的 lockfile 描述同一个依赖树。
 *
 * 只做"名字集合"级别的一致性：lockfile 里 importers 段列出的依赖必须都在
 * package.json 里，反之亦然。版本数值不比较——`^` 区间在 lockfile 里落成具体
 * 版本是 pnpm 的正常行为，逐字符比较必然误报。
 */
async function checkPackageLockAgreement(rootPackageJson) {
  const lockfile = await readFile(ROOT_LOCKFILE, 'utf8');
  const importerBlock = lockfile
    .split(/^importers:\s*$/mu)[1]
    ?.split(/^packages:/mu)[0];
  if (!importerBlock) {
    fail('lockfile', '无法从 pnpm-lock.yaml 解析 importers 段');
    return;
  }
  const declared = new Set([
    ...Object.keys(rootPackageJson.dependencies ?? {}),
    ...Object.keys(rootPackageJson.devDependencies ?? {}),
  ]);
  // importers 段的缩进是固定的：`.:` 两格、`dependencies:` 四格、包名六格、
  // `specifier`/`version` 八格。按缩进取六格的行就是依赖名，不必区分依赖类型。
  const locked = new Set();
  for (const line of importerBlock.split('\n')) {
    const match = /^ {6}'?([^\s':][^':]*)'?:$/u.exec(line);
    if (match) locked.add(match[1]);
  }
  if (locked.size === 0) {
    fail('lockfile', '没解析到任何依赖条目，解析规则需要更新');
    return;
  }
  for (const name of declared) {
    if (!locked.has(name)) {
      fail('lockfile', `${name} 在 package.json 里，但 lockfile 没记录`);
    }
  }
  for (const name of locked) {
    if (!declared.has(name) && !name.startsWith('@types/')) {
      fail('lockfile', `${name} 在 lockfile 里，但 package.json 已删除`);
    }
  }
}

/**
 * 断言 6：oxc 工具链必须锁精确版本。
 *
 * 参考 vben `0b863783e`（#8481，oxc locked pairing）：oxlint 与 oxfmt 之间存在规则集
 * 兼容矩阵，两者用 `^` 各自浮动时会分别解析到不同批次，出现"lint 说没问题、
 * fmt 按另一套规则改写"的错位。浮动也意味着任何一次 `pnpm install` 都可能把
 * 工具链换掉——历史上产物就因此从 oxlint 1.68 漂到 1.95，新规则直接把模板判红。
 */
const PINNED_TOOLCHAIN = ['oxlint', 'oxfmt'];

function checkPinnedToolchain(rootPackageJson) {
  const devDependencies = rootPackageJson.devDependencies ?? {};
  for (const name of PINNED_TOOLCHAIN) {
    const range = devDependencies[name];
    if (!range) {
      fail('toolchain', `devDependencies 里缺少 ${name}`);
      continue;
    }
    if (!/^\d+\.\d+\.\d+/u.test(range)) {
      fail(
        'toolchain',
        `${name} 必须锁精确版本（当前 ${range}）：oxc 各版本间的规则集不兼容，浮动会让 lint/fmt 对不上`,
      );
    }
  }
}

/**
 * 断言 7：`create-qin-admin` 的模板依赖范围必须覆盖模板包当前版本。
 *
 * 两个包的版本号**不需要**对齐：模板每次修 bug 都发，CLI 只有 148 行的入口脚本变了才发，
 * 而且它运行时会自己去 registry 取 latest 模板（`packages/create-qin-admin/index.mjs`），
 * 所以 `CLI 0.1.3 + 模板 1.0.4` 是正常组合。
 *
 * 真正会坑人的是发布顺序：模板 1.0.4 还没发就先发依赖 `^1.0.4` 的 CLI，
 * `npx create-qin-admin` 在 registry 上解析不到就装不上；模板跳到 2.0.0 时
 * 老的 `^1.x` 也不再覆盖。这两件事都只在发布后才炸，所以在这里挡。
 */
function parseVersionRange(range) {
  const trimmed = String(range).trim();
  const caret = /^\^(\d+)\.(\d+)\.(\d+)/u.exec(trimmed);
  if (caret) {
    const [major, minor, patch] = caret.slice(1).map(Number);
    // ^1.2.3 = >=1.2.3 <2.0.0；^0.2.3 = >=0.2.3 <0.3.0；^0.0.3 = >=0.0.3 <0.0.4
    return (version) => {
      if (version.major !== major) return false;
      if (major > 0) return true;
      if (version.minor !== minor) return false;
      return minor > 0 || version.patch === patch;
    };
  }
  const tilde = /^~(\d+)\.(\d+)\.(\d+)/u.exec(trimmed);
  if (tilde) {
    const [major, minor, patch] = tilde.slice(1).map(Number);
    return (version) =>
      version.major === major &&
      version.minor === minor &&
      version.patch >= patch;
  }
  const exact = /^(\d+)\.(\d+)\.(\d+)$/u.exec(trimmed);
  if (exact) {
    const [major, minor, patch] = exact.slice(1).map(Number);
    return (version) =>
      version.major === major &&
      version.minor === minor &&
      version.patch === patch;
  }
  return undefined;
}

function toVersion(text) {
  const match = /^(\d+)\.(\d+)\.(\d+)/u.exec(String(text).trim());
  if (!match) return undefined;
  const [major, minor, patch] = match.slice(1).map(Number);
  return { major, minor, patch };
}

async function checkCliDependency(rootPackageJson) {
  if (!existsSync(CLI_PACKAGE) || !existsSync(CLI_ENTRY)) {
    fail(
      'create-qin-admin',
      '缺少 packages/create-qin-admin/{package.json,index.mjs}',
    );
    return;
  }

  const templateName = rootPackageJson.name;
  const templateVersion = toVersion(rootPackageJson.version);
  const cli = await readJson(CLI_PACKAGE);
  const declaredRange = cli.dependencies?.[templateName];

  if (!templateVersion) {
    fail(
      'create-qin-admin',
      `根 package.json 的 version 无法解析：${rootPackageJson.version}`,
    );
    return;
  }
  if (!declaredRange) {
    fail(
      'create-qin-admin',
      `dependencies 里缺少 ${templateName}（CLI 靠它找生成器）`,
    );
  } else {
    const covers = parseVersionRange(declaredRange);
    if (!covers) {
      fail(
        'create-qin-admin',
        `无法解析 ${templateName} 的依赖范围 ${declaredRange}（只支持 ^ / ~ / 精确版本）`,
      );
    } else if (!covers(templateVersion)) {
      fail(
        'create-qin-admin',
        `依赖范围 ${declaredRange} 不覆盖模板包当前版本 ${rootPackageJson.version}：` +
          '先发模板包再发 CLI，或把范围抬到能覆盖当前版本',
      );
    }
  }

  // 模板包必须真的带着生成器入口，否则 CLI 转发参数时会 MODULE_NOT_FOUND。
  if (!existsSync(join(REPO_ROOT, GENERATOR_ENTRY))) {
    fail('create-qin-admin', `模板包缺少生成器入口 ${GENERATOR_ENTRY}`);
  }

  // CLI 里硬编码了包名做 require.resolve 与 registry 查询，改名时必须同步改这里。
  const entry = await readFile(CLI_ENTRY, 'utf8');
  const declaredName = /const PACKAGE_NAME = '([^']+)'/u.exec(entry)?.[1];
  if (declaredName && declaredName !== templateName) {
    fail(
      'create-qin-admin',
      `index.mjs 里的 PACKAGE_NAME 是 ${declaredName}，与根 package.json 的 name ${templateName} 不一致`,
    );
  }
}

async function main() {
  const rootPackageJson = await readJson(join(REPO_ROOT, 'package.json'));
  await checkLockfile();
  await checkTemplateDependencies(rootPackageJson);
  await checkMinimalManifest();
  checkPinnedToolchain(rootPackageJson);
  await checkCliDependency(rootPackageJson);
  if (existsSync(ROOT_LOCKFILE)) {
    await checkPackageLockAgreement(rootPackageJson);
  }

  if (problems.length === 0) {
    console.log('✔ 模板依赖、lockfile 与 minimal 剪枝条目一致');
    return;
  }
  console.error(`✖ 发现 ${problems.length} 处依赖一致性问题：`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
}

await main();
