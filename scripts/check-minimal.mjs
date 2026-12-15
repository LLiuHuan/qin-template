#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';
import { spawn } from 'node:child_process';

/**
 * 最小模板层的产物断言门禁（templates/minimal 是所有产物的基线层）。
 *
 * 为什么需要它：`templates/<lib>/manifest.json` 大多只往 `package.json` 注入一个 UI 库，
 * 真正决定产物形态的是 minimal 层的 39 条 `remove` 与 8 条 `replacements`。
 * 这些条目一旦因为仓库代码改名而失效，生成器不会报错——它会安静地不剪、不改，
 * 于是产物里留着本该删掉的页面、或者缺一条语言 key。这类问题在 `check-products`
 * 里看不出来（typecheck 照样过，因为多出来的页面本身是合法的）。
 *
 * 校验全部是对生成结果的**静态断言**，不需要安装依赖，几秒钟跑完：
 *   1. 该删的目录真的不在
 *   2. 该改的文本真的改了（前端路由模式、语言 key、README、升级脚本）
 *   3. 剪枝没有留下悬空引用（路由只挂 dashboard + demo）
 *   4. 仓库专属文件没有漏进产物（docs/templates/ARCHITECTURE.md/.github/…）
 *   5. API 语言层的文档确实进来了
 *
 * 用法：
 *   node scripts/check-minimal.mjs            # 生成到临时目录并断言
 *   node scripts/check-minimal.mjs <产物目录>  # 断言一个已生成的产物（跳过生成）
 */

const REPO_ROOT = fileURLToPath(new URL('../', import.meta.url));
const problems = [];

function fail(message) {
  problems.push(message);
}

async function exists(path) {
  try {
    await readdir(path);
    return true;
  } catch {
    return existsSync(path);
  }
}

function run(command, args, { cwd = REPO_ROOT } = {}) {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit' });
    child.on('error', () => resolvePromise(false));
    child.on('close', (code) => resolvePromise(code === 0));
  });
}

/** 该删的路径必须真的不在（顺带覆盖"生成器 remove 通配"这条逻辑）。 */
const REMOVED_PATHS = [
  'src/views/system',
  'src/views/auth/register',
  'src/views/auth/forgot-password',
  'src/views/tool',
  'src/views/features',
  'src/views/dashboard/analysis',
  'src/views/dashboard/monitor',
  'src/router/modules/examples.ts',
  'src/router/modules/operation.ts',
  'src/router/modules/system.ts',
  'e2e/access-mode.spec.ts',
  'e2e/system-user.spec.ts',
  'e2e/visual-system-pages.spec.ts',
  'tests/views/system-cron-utils.spec.ts',
  'visual',
  'ARCHITECTURE.md',
  'templates',
  'docs/architecture-evolution-2026-11-20.md',
  'docs/vben-comparison-2026-11-26.md',
];

/** 仓库自己的文件不该漏进产物（ALWAYS_EXCLUDE + .npmignore 的共同职责）。 */
const REPOSITORY_ONLY_PATHS = [
  '.github',
  '.npmignore',
  'AGENTS.md',
  'RELEASING.md',
  'packages',
  'scripts/check-products.mjs',
];

async function checkRemoved(target) {
  for (const path of REMOVED_PATHS) {
    if (await exists(join(target, path))) {
      fail(`剪枝失效：${path} 仍在产物里`);
    }
  }
  for (const path of REPOSITORY_ONLY_PATHS) {
    if (await exists(join(target, path))) {
      fail(`仓库专属文件漏进产物：${path}`);
    }
  }
}

async function readIfExists(path) {
  return (await exists(path)) ? readFile(path, 'utf8') : '';
}

/** 该改的文本真的改了：前端路由模式、语言 key、README、升级脚本。 */
async function checkReplacements(target) {
  const appPreferences = await readIfExists(
    join(target, 'src/utils/preference/app.ts'),
  );
  if (!appPreferences.includes("accessMode: 'frontend'")) {
    fail(
      'replacements 失效：accessMode 没有改成 frontend（产物会去找后端菜单）',
    );
  }

  for (const locale of ['zh-CN', 'en-US']) {
    const content = await readIfExists(
      join(target, `src/locales/langs/${locale}.ts`),
    );
    for (const key of ['demo', 'demoComponents', 'systemUser', 'save']) {
      if (!content.includes(`${key}:`)) {
        fail(`replacements 失效：语言包 ${locale} 缺少 ${key} key`);
      }
    }
  }

  const readme = await readIfExists(join(target, 'README.md'));
  if (!readme.includes('由 qin-admin-template 生成')) {
    fail('replacements 失效：README 没被替换成产物版本');
  }

  const upgradeScript = await readIfExists(join(target, 'scripts/upgrade.mjs'));
  if (!upgradeScript) {
    fail('缺少 scripts/upgrade.mjs（模板更新能力）');
  }
  if (!(await exists(join(target, 'src/theme')))) {
    fail('缺少 src/theme（产物里的库主题注入层）');
  }
  if (await exists(join(target, 'src/ui'))) {
    fail('产物里不该有 src/ui（契约层已按 Vben 模式移除）');
  }
}

/** 剪枝后不能留下悬空引用。 */
async function checkDanglingReferences(target) {
  const asyncRoutes = await readIfExists(
    join(target, 'src/router/routes/async.ts'),
  );
  if (!asyncRoutes) {
    fail('缺少 src/router/routes/async.ts');
  } else {
    for (const expected of ['dashboardRoute', 'demoRoute']) {
      if (!asyncRoutes.includes(expected)) {
        fail(`async.ts 没有挂载 ${expected}`);
      }
    }
    for (const unexpected of ['exampleRoutes', 'operationRoutes']) {
      if (asyncRoutes.includes(unexpected)) {
        fail(`async.ts 仍引用已剪掉的 ${unexpected}`);
      }
    }
  }

  const demoView = join(target, 'src/views/demo/index.vue');
  if (!(await exists(demoView))) {
    fail('缺少 src/views/demo/index.vue（组件演示页）');
  } else {
    const demo = await readIfExists(demoView);
    if (!demo.includes('route.demo')) {
      fail('demo 页缺少标题 i18n key（e2e 依赖 h1 文案）');
    }
  }

  for (const view of ['dashboard', 'account/profile', 'auth/login']) {
    if (!(await exists(join(target, `src/views/${view}/index.vue`)))) {
      fail(`缺少示例页 src/views/${view}/index.vue`);
    }
  }

  const pageSpecs = (await readdir(join(target, 'e2e')))
    .filter((name) => name.endsWith('.spec.ts'))
    .toSorted();
  if (pageSpecs.join(',') !== 'app.smoke.spec.ts') {
    fail(`产物 e2e 应只剩 app.smoke.spec.ts，实际：${pageSpecs.join(', ')}`);
  }

  // 产物是业务项目，不该带着模板仓库自己的 npm scripts：
  // 它们指向的脚本文件（scripts/create、scripts/check-products.mjs…）并没有进产物。
  const productPackage = JSON.parse(
    await readFile(join(target, 'package.json'), 'utf8'),
  );
  const scripts = productPackage.scripts ?? {};
  for (const name of [
    'prepack',
    'prepublishOnly',
    'products:check',
    'release:check',
    'create',
  ]) {
    if (name in scripts) {
      fail(`产物 package.json 仍留着模板仓库专属脚本 ${name}`);
    }
  }
  for (const name of ['upgrade', 'check', 'dev', 'build', 'test:e2e']) {
    if (!(name in scripts)) fail(`产物 package.json 缺少脚本 ${name}`);
  }
  // 每个脚本都要能真的跑起来：它提到的 `node scripts/xxx.mjs` 必须存在，
  // 它串联的 `pnpm run yyy` 必须在 scripts 里。
  // 这条断言是通用的——`deps:check`、`minimal:check` 都曾同时漏掉"脚本文件不剪"
  // 和"聚合脚本仍引用它"两种写法，靠维护名单盯不住。
  for (const [name, command] of Object.entries(scripts)) {
    for (const [, scriptPath] of String(command).matchAll(
      /(?:^|[&;|]\s*)node\s+(scripts\/[\w./-]+\.mjs)/gu,
    )) {
      if (!existsSync(join(target, scriptPath))) {
        fail(`产物脚本 ${name} 指向不存在的文件 ${scriptPath}`);
      }
    }
    for (const [, reference] of String(command).matchAll(
      /pnpm run ([\w:-]+)/gu,
    )) {
      if (!(reference in scripts)) {
        fail(`产物脚本 ${name} 调用了不存在的脚本 ${reference}`);
      }
    }
  }
  const templateMarker = productPackage.qinAdmin ?? {};
  if (templateMarker.template !== 'shadcn') {
    fail('产物 package.json 缺少 qinAdmin.template 标记');
  }

  const backendDoc = await readIfExists(join(target, 'docs/backend.md'));
  if (!backendDoc) {
    fail('缺少 docs/backend.md（后端语言层文档）');
  } else if (!backendDoc.includes('8000')) {
    fail('docs/backend.md 没有写后端地址（内容可能被旧版本覆盖）');
  }
}

/**
 * 基座仓库里的 e2e 用例必须显式登记剪枝，否则会随产物一起发布。
 *
 * 产物 e2e 门禁会跑 `e2e/*.spec.ts` 全量；临时验证用的 spec（如 `tmp-*.spec.ts`）
 * 或新增用例忘了登记时，产物会带着它进 CI 并必然失败。这里在生成前用基座
 * 文件列表对照 manifest，把「漏登记」提前到本地门禁暴露。
 */
const PRODUCT_SAFE_SPECS = new Set(['app.smoke.spec.ts']);

async function checkE2ePruning() {
  const manifest = JSON.parse(
    await readFile(join(REPO_ROOT, 'templates/minimal/manifest.json'), 'utf8'),
  );
  const removed = new Set(manifest.remove ?? []);
  const specs = (await readdir(join(REPO_ROOT, 'e2e'))).filter((name) =>
    name.endsWith('.spec.ts'),
  );
  for (const spec of specs) {
    if (PRODUCT_SAFE_SPECS.has(spec)) continue;
    if (!removed.has(`e2e/${spec}`)) {
      fail(
        `e2e/${spec} 未登记到 templates/minimal/manifest.json 的 remove：` +
          '会随产物发布并被产物 e2e 门禁执行（临时探针请先删除）',
      );
    }
  }
}

async function main() {
  const [existingTarget] = process.argv
    .slice(2)
    .filter((arg) => !arg.startsWith('-'));
  let target = existingTarget;
  const temporary = !target;
  if (temporary) {
    const root = await mkdtemp(join(tmpdir(), 'qin-minimal-check-'));
    target = join(root, 'product');
    console.log(`生成最小产物：${target}`);
    const generated = await run('node', [
      'scripts/create/index.mjs',
      target,
      '--ui',
      'shadcn',
      '--api',
      'go',
      '--no-install',
    ]);
    if (!generated) {
      console.error('✖ 生成失败，后续断言跳过');
      process.exitCode = 1;
      return;
    }
  } else {
    console.log(`校验已有产物：${relative(process.cwd(), target) || target}`);
  }

  try {
    await checkE2ePruning();
    await checkRemoved(target);
    await checkReplacements(target);
    await checkDanglingReferences(target);
  } finally {
    if (temporary) {
      await rm(join(target, '..'), { force: true, recursive: true });
    }
  }

  if (problems.length === 0) {
    console.log('✔ 最小模板层断言全部通过');
    return;
  }
  console.error(`✖ 最小模板层发现 ${problems.length} 处问题：`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
}

await main();
