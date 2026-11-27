#!/usr/bin/env node
/**
 * 六种产物（shadcn / naive / element / antd / antdv-next / tdesign）的本地等价门禁。
 *
 *   node scripts/check-products.mjs                 # 全部库，跑 typecheck/build/test/lint/bundle
 *   node scripts/check-products.mjs --ui naive      # 只跑一个库
 *   node scripts/check-products.mjs --ui all --e2e  # 额外跑 e2e（每个库一个独立端口）
 *   node scripts/check-products.mjs --keep          # 保留生成目录（默认也保留，方便排查）
 *
 * CI 里 `.github/workflows/products.yml` 用矩阵调用本脚本，每个库一个 job：
 *   node scripts/check-products.mjs --ui <lib> --e2e
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const REPO_ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));
const TEMPLATES_ROOT = join(REPO_ROOT, 'templates');
// 产物不能生成在模板仓库内部：copyTemplate 会把仓库复制进自己的子目录（EINVAL）。
const OUTPUT_ROOT = join(tmpdir(), 'qin-admin-products');

/** 与生成器同源：扫 templates/<lib>/manifest.json 决定有哪些库（minimal 是基线层）。 */
async function listLibraries() {
  const entries = await readdir(TEMPLATES_ROOT, { withFileTypes: true });
  const libraries = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === 'minimal') continue;
    if (existsSync(join(TEMPLATES_ROOT, entry.name, 'manifest.json'))) {
      libraries.push(entry.name);
    }
  }
  return libraries.toSorted((left, right) => left.localeCompare(right));
}

function parseArguments(argv) {
  const options = { e2e: false, keep: true, ui: '' };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--') continue;
    if (argument === '--e2e') {
      options.e2e = true;
      continue;
    }
    if (argument === '--keep') {
      options.keep = true;
      continue;
    }
    if (argument.startsWith('--ui')) {
      const [flag, inlineValue] = argument.split('=');
      options.ui = inlineValue ?? argv[index + 1];
      if (flag === '--ui' && inlineValue === undefined) index += 1;
      continue;
    }
    throw new Error(`未知参数：${argument}`);
  }
  return options;
}

/** 跑一条命令：成功返回 true，失败打印输出尾部并返回 false（不抛错，便于把所有库跑完）。 */
function run(command, args, { cwd = REPO_ROOT, env = {} } = {}) {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...env },
    });
    let output = '';
    child.stdout.on('data', (chunk) => {
      output += chunk;
    });
    child.stderr.on('data', (chunk) => {
      output += chunk;
    });
    child.on('error', (error) => {
      console.error(`  ! ${command} 启动失败：${error.message}`);
      resolvePromise(false);
    });
    child.on('close', (code) => {
      if (code === 0) {
        resolvePromise(true);
        return;
      }
      const tail = output.trim().split('\n').slice(-40).join('\n');
      console.error(`  ! ${command} ${args.join(' ')} 失败（退出码 ${code}）`);
      if (tail) console.error(tail);
      resolvePromise(false);
    });
  });
}

async function checkOne(library, index, options) {
  const target = join(OUTPUT_ROOT, library);
  console.log(`\n=== ${library} → ${relative(REPO_ROOT, target)} ===`);

  await rm(target, { force: true, recursive: true });
  // 交给生成器安装：它会先按模板 lockfile 装（版本与模板完全一致），再用 `pnpm add` 只注入
  // 目标 UI 库。若这里用 --no-install 再自己 install，pnpm 会因为 package.json 多了依赖而
  // 全量重解析，产物跑在新版本工具上（曾因此被新版 oxlint 的规则判红）。
  const generated = await run(
    'node',
    ['scripts/create/index.mjs', target, '--ui', library],
    { cwd: REPO_ROOT },
  );
  if (!generated) return false;

  /** @type {[string, string[]][]} */
  const steps = [
    ['typecheck', ['run', 'typecheck']],
    ['build', ['run', 'build']],
    ['bundle:check', ['run', 'bundle:check']],
    ['lint', ['run', 'lint']],
    ['fmt:check', ['run', 'fmt:check']],
    ['test', ['run', 'test']],
  ];
  for (const [name, args] of steps) {
    const ok = await run('pnpm', args, { cwd: target });
    console.log(`  ${ok ? '✔' : '✖'} ${name}`);
    if (!ok) return false;
  }

  if (options.e2e) {
    // 每个库一个独立端口，避免并行/连续执行时 playwright 的 reuseExistingServer 串台。
    const port = String(5460 + index);
    // 只在新机器（CI）上装浏览器：本地重复安装会写 ~/Library/Caches（沙箱外），且已有缓存。
    if (process.env.CI || process.env.INSTALL_BROWSER === '1') {
      const browserArgs = ['exec', 'playwright', 'install'];
      if (process.env.CI) browserArgs.push('--with-deps');
      browserArgs.push('chromium');
      const installedBrowser = await run('pnpm', browserArgs, { cwd: target });
      if (!installedBrowser) return false;
    }
    const ok = await run('pnpm', ['run', 'test:e2e'], {
      cwd: target,
      env: { PLAYWRIGHT_PORT: port },
    });
    console.log(`  ${ok ? '✔' : '✖'} e2e（端口 ${port}）`);
    if (!ok) return false;
  }

  return true;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const libraries = await listLibraries();
  // `--ui all`（或省略）跑全部；也支持逗号分隔的多个库，方便本地只跑改过的那几个。
  const requested = options.ui
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const selected =
    requested.length === 0 || (requested.length === 1 && requested[0] === 'all')
      ? libraries
      : libraries.filter((library) => requested.includes(library));
  if (selected.length === 0) {
    console.error(
      `没有匹配的产物库：${options.ui || '(空)'}（可选：${libraries.join(' / ')}）`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `产物门禁：${selected.join(' / ')}${options.e2e ? '（含 e2e）' : ''}`,
  );

  const results = [];
  for (const [index, library] of selected.entries()) {
    const ok = await checkOne(library, index, options);
    results.push({ library, ok });
    if (!ok) {
      // 一个库失败后继续跑完其余库，最后统一报告，方便一次看到所有问题。
      console.error(`  → ${library} 未通过，继续下一个`);
    }
  }

  console.log('\n=== 汇总 ===');
  for (const result of results) {
    console.log(`${result.ok ? '✔' : '✖'} ${result.library}`);
  }
  const failed = results.filter((result) => !result.ok);
  if (failed.length > 0) {
    process.exitCode = 1;
    console.error(
      `\n未通过：${failed.map((result) => result.library).join(', ')}`,
    );
  } else {
    console.log('\n全部产物通过。');
  }
}

await main();
