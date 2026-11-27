#!/usr/bin/env node
/**
 * qin-admin-template 生成器（M3，见 ARCHITECTURE.md §5）。
 *
 *   node scripts/create/index.mjs my-admin --ui naive
 *   node scripts/create/index.mjs my-admin --ui shadcn --pm pnpm
 *   node scripts/create/index.mjs my-admin --ui naive --api go   # 后端语言（当前只有 go）
 *   node scripts/create/index.mjs my-admin --ui naive --dry-run
 *   node scripts/create/index.mjs my-admin --ui naive --verify
 *   node scripts/create/index.mjs ./existing --adopt --ref master   # 给已生成的项目补 git 升级基线
 *
 * 可升级性（ARCHITECTURE.md §5.6）：默认会在产物里 `git init` 并建立两个提交
 * （模板快照 / 剪枝后的项目），再加一个指向模板仓库的 `upstream` remote；
 * 后续 `pnpm run upgrade` 用 git 三方合并把模板更新合进来。`--no-git` 可关掉。
 *
 * 设计约束（避免生成器变成"第二个框架"）：
 *   1. 只做三类操作：删路径、文本替换、JSON 合并。禁止改写 AST / 正则重排代码。
 *   2. 清单按层组织：`templates/minimal/manifest.json` 是与 UI 库无关的最小示例基线，
 *      `templates/<ui>/manifest.json` 用 `extends` 继承它并叠加自己那层（页面覆盖、依赖）。
 *   3. 文本替换必须"命中才写"：锚点失配直接报错，避免模板演进而生成器静默失效。
 */

import { spawn } from 'node:child_process';
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const REPO_ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)));
/**
 * 模板根目录。默认就是本仓库；
 * 通过 `create-qin-admin` 运行时指向已安装的 `qin-admin-template` 包（那里没有 .git）。
 */
let TEMPLATE_ROOT = REPO_ROOT;
let TEMPLATES_ROOT = join(TEMPLATE_ROOT, 'templates');

function setTemplateRoot(directory) {
  TEMPLATE_ROOT = resolve(directory);
  TEMPLATES_ROOT = join(TEMPLATE_ROOT, 'templates');
  return TEMPLATE_ROOT;
}

/**
 * 可从 `templates/` 目录自动发现：任何带 `manifest.json` 的子目录都是一个可选 UI 库。
 * 加减库只改模板目录，不用回来改生成器（`minimal` 是基线层，不是可选产物）。
 */
async function listSupportedUi() {
  const entries = await readdir(TEMPLATES_ROOT, { withFileTypes: true });
  const supported = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === 'minimal') continue;
    if (await exists(join(TEMPLATES_ROOT, entry.name, 'manifest.json'))) {
      supported.push(entry.name);
    }
  }
  return supported.toSorted((left, right) => left.localeCompare(right));
}

/**
 * 可选的后端语言：`templates/api/<lang>/manifest.json`。
 * 生成器只认清单里声明的东西（当前只有 go：登录接口契约 + 环境变量说明），
 * 以后加 java / node 只加目录，不改生成器。
 */
async function listSupportedApi() {
  const root = join(TEMPLATES_ROOT, 'api');
  if (!(await exists(root))) return [];
  const entries = await readdir(root, { withFileTypes: true });
  const supported = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (await exists(join(root, entry.name, 'manifest.json'))) {
      supported.push(entry.name);
    }
  }
  return supported.toSorted((left, right) => left.localeCompare(right));
}

/** 读取后端语言清单（没有 extends，单层）。 */
async function readApiManifest(api) {
  const directory = join(TEMPLATES_ROOT, 'api', api);
  const manifestPath = join(directory, 'manifest.json');
  if (!(await exists(manifestPath))) return null;
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  return {
    api,
    description: manifest.description ?? '',
    fileRoots: [join(directory, 'files')],
    label: manifest.label ?? api,
    packageJsonPatch: manifest.packageJsonPatch ?? { dependencies: {} },
    remove: manifest.remove ?? [],
    replacements: manifest.replacements ?? [],
  };
}

/** 永远不复制到产物里的东西（构建产物、依赖、本地缓存、仓库自身文档）。 */
const ALWAYS_EXCLUDE = [
  '.DS_Store',
  '.git',
  '.github',
  '.history',
  '.idea',
  '.npmignore',
  '.playwright-cli',
  '.pnpm-store',
  '.tmp',
  '.vite',
  '.vscode',
  'AGENTS.md',
  'ARCHITECTURE.md',
  'RELEASING.md',
  'coverage',
  'dist',
  'docs',
  'node_modules',
  'output',
  // create-qin-admin 是发布用的包装包，不进业务项目。
  'packages',
  'playwright-report',
  'release',
  'scripts/check-deps.mjs',
  'scripts/check-minimal.mjs',
  'scripts/check-products.mjs',
  'scripts/create',
  'templates',
  'test',
  'test-results',
  'tsconfig.app.tsbuildinfo',
  'tsconfig.node.tsbuildinfo',
];

function parseArguments(argv) {
  const options = {
    adopt: false,
    api: 'go',
    dryRun: false,
    force: false,
    git: true,
    install: true,
    pm: 'pnpm',
    ref: '',
    templateDir: '',
    templateUrl: '',
    ui: 'shadcn',
    verify: false,
  };
  const positional = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    // `npm run create -- ./my-admin` 会把分隔符 `--` 原样传进来，跳过它。
    if (argument === '--') continue;
    if (!argument.startsWith('-')) {
      positional.push(argument);
      continue;
    }
    const [flag, inlineValue] = argument.split('=');
    const value = inlineValue ?? argv[index + 1];
    switch (flag) {
      case '--ui': {
        options.ui = value;
        if (inlineValue === undefined) index += 1;
        break;
      }
      case '--api': {
        options.api = value;
        if (inlineValue === undefined) index += 1;
        break;
      }
      case '--pm': {
        options.pm = value;
        if (inlineValue === undefined) index += 1;
        break;
      }
      case '--dry-run': {
        options.dryRun = true;
        break;
      }
      case '--force': {
        options.force = true;
        break;
      }
      case '--no-install': {
        options.install = false;
        break;
      }
      case '--verify': {
        options.verify = true;
        break;
      }
      case '--no-git': {
        options.git = false;
        break;
      }
      case '--adopt': {
        options.adopt = true;
        break;
      }
      case '--ref': {
        options.ref = value;
        if (inlineValue === undefined) index += 1;
        break;
      }
      case '--template-dir': {
        options.templateDir = value;
        if (inlineValue === undefined) index += 1;
        break;
      }
      case '--template-url': {
        options.templateUrl = value;
        if (inlineValue === undefined) index += 1;
        break;
      }
      default: {
        throw new Error(`未知参数：${flag}`);
      }
    }
  }
  return { name: positional[0], options };
}

/** 目录名（去掉路径部分），用于 README 标题插值。 */
function projectNameOf(name) {
  return String(name).split(/[\\/]/u).filter(Boolean).at(-1) ?? String(name);
}

/** package.json 的 name 必须是 npm 合法名：小写、只留字母数字与 -/_ 。 */
function projectPackageName(name) {
  return projectNameOf(name)
    .replace(/[^\w-]/gu, '-')
    .toLowerCase();
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** 逐项复制模板，跳过排除清单与构建残留。 */
async function copyTemplate(target) {
  await cp(TEMPLATE_ROOT, target, {
    dereference: true,
    filter: (source) => {
      const relativePath = relative(TEMPLATE_ROOT, source).replaceAll(
        '\\',
        '/',
      );
      if (!relativePath) return true;
      if (relativePath.endsWith('.tsbuildinfo')) return false;
      return !ALWAYS_EXCLUDE.some(
        (excluded) =>
          relativePath === excluded || relativePath.startsWith(`${excluded}/`),
      );
    },
    recursive: true,
  });
}

/**
 * npm 打包会剔除 lockfile，包模式（`--template-dir` 指向解包目录）里就没有 `pnpm-lock.yaml`。
 * 没有 lock，产物第一次 `pnpm install` 会把 `^` 依赖全部解析到最新，工具链随之漂移。
 * 所以发布时用 `prepack` 把 lock 预置到 `scripts/create/`，这里再补回项目根目录。
 */
async function restorePackageLockfile(target) {
  if (await exists(join(target, 'pnpm-lock.yaml'))) return;
  const preset = join(TEMPLATE_ROOT, 'scripts/create/pnpm-lock.yaml');
  if (!(await exists(preset))) return;
  await cp(preset, join(target, 'pnpm-lock.yaml'));
  console.log('  + 补回模板 lockfile（包内预置副本）');
}

/** 读取清单链：`extends` 指向上层清单名，父层先应用、子层叠加。 */
async function readManifestChain(ui, seen = new Set()) {
  if (seen.has(ui)) throw new Error(`清单 extends 出现环：${ui}`);
  seen.add(ui);

  const manifestPath = join(TEMPLATES_ROOT, ui, 'manifest.json');
  if (!(await exists(manifestPath))) return null;
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

  const parents = manifest.extends
    ? await readManifestChain(manifest.extends, seen)
    : null;
  if (manifest.extends && parents === null) {
    throw new Error(`清单 ${ui}.extends 指向的 ${manifest.extends} 不存在`);
  }

  // 先把父层清单落到局部变量：既避免 `...undefined` 的 spread 告警，
  // 也避免 `...(x ?? {})` 被 unicorn 判成"多余的兜底"。
  const parentFileRoots = parents?.fileRoots ?? [];
  const parentPatch = parents?.packageJsonPatch ?? {};
  const parentRemove = parents?.remove ?? [];
  const parentReplacements = parents?.replacements ?? [];

  return {
    // 文件覆盖目录按「父层 → 子层」顺序应用，子层同名文件胜出。
    fileRoots: [...parentFileRoots, join(TEMPLATES_ROOT, ui, 'files')],
    packageJsonPatch: {
      ...parentPatch,
      ...manifest.packageJsonPatch,
      dependencies: {
        ...parentPatch.dependencies,
        ...manifest.packageJsonPatch?.dependencies,
      },
      // 只属于模板仓库维护者的 npm scripts（prepack / prepublishOnly / products:check…）：
      // 它们引用的脚本文件已经被 ALWAYS_EXCLUDE 排除，留着产物执行就会报找不到文件。
      // 用独立的 removeScripts 而不是"整个 scripts 表覆盖"，这样子层新增的脚本不会被父层抹掉。
      removeScripts: [
        ...new Set([
          ...(parentPatch.removeScripts ?? []),
          ...(manifest.packageJsonPatch?.removeScripts ?? []),
        ]),
      ],
    },
    remove: [...new Set([...parentRemove, ...(manifest.remove ?? [])])],
    replacements: [...parentReplacements, ...(manifest.replacements ?? [])],
    ui,
  };
}

async function removePaths(target, paths) {
  for (const path of paths) {
    const absolute = join(target, path);
    if (!(await exists(absolute))) continue;
    await rm(absolute, { force: true, recursive: true });
    console.log(`  - 删除 ${path}`);
  }
}

/** 列出目录下的所有文件（相对路径），用于记录"哪些文件是模板覆盖出来的"。 */
async function listFiles(root, base = root) {
  const entries = await readdir(root, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(absolute, base)));
      continue;
    }
    files.push(relative(base, absolute).replaceAll('\\', '/'));
  }
  return files;
}

async function copyOverrides(root, target) {
  if (!(await exists(root))) return;
  await cp(root, target, { dereference: true, force: true, recursive: true });
}

/** 文本替换：锚点不存在或替换后无变化都视为模板漂移，直接报错。 */
async function applyReplacements(target, replacements = [], variables = {}) {
  for (const replacement of replacements) {
    const absolute = join(target, replacement.file);
    if (!(await exists(absolute))) {
      throw new Error(`文本替换目标不存在：${replacement.file}`);
    }
    const source = await readFile(absolute, 'utf8');
    if (!source.includes(replacement.exact) && !replacement.regex) {
      throw new Error(
        `文本替换未命中：${replacement.file} 不含 ${JSON.stringify(replacement.exact)}`,
      );
    }
    let withValue = String(replacement.with);
    for (const [key, value] of Object.entries(variables)) {
      withValue = withValue.replaceAll(`{{${key}}}`, value);
    }
    const pattern = replacement.regex
      ? new RegExp(replacement.regex, replacement.flags ?? 'u')
      : replacement.exact;
    const next = source.replace(pattern, withValue);
    if (next === source && !replacement.optional) {
      throw new Error(`文本替换无效（值未变化）：${replacement.file}`);
    }
    await writeFile(absolute, next);
    console.log(`  ~ 改写 ${replacement.file}`);
  }
}

/** oxfmt 会按字母序整理依赖/脚本，产物要一次写对，否则生成后 fmt:check 直接红。 */
function sortRecord(record) {
  if (!record) return record;
  return Object.fromEntries(
    Object.entries(record).toSorted(([left], [right]) =>
      left.localeCompare(right),
    ),
  );
}

async function mergePackageJson(target, patch) {
  const manifestPath = join(target, 'package.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  // `removeScripts` 是 manifest 的指令（要删掉哪些模板仓库专属脚本），不是 package.json 的字段，
  // 所以先摘出来，最后再从合并结果里删掉对应 script。
  const { removeScripts = [], ...packagePatch } = patch;
  const next = {
    ...manifest,
    ...packagePatch,
    dependencies: { ...manifest.dependencies, ...patch.dependencies },
    devDependencies: {
      ...manifest.devDependencies,
      ...patch.devDependencies,
    },
    scripts: { ...manifest.scripts, ...patch.scripts },
  };
  for (const name of removeScripts) delete next.scripts[name];
  await dropUnrunnableScripts(target, next.scripts);
  for (const key of [
    'dependencies',
    'devDependencies',
    'peerDependencies',
    'scripts',
  ]) {
    if (next[key]) next[key] = sortRecord(next[key]);
  }
  await writeFile(manifestPath, `${JSON.stringify(next, null, 2)}\n`);
  console.log('  ~ 合并 package.json');
}

/**
 * 删掉"指向的文件没进产物"的脚本，以及其它脚本里对它们的引用。
 *
 * 模板仓库的 `package.json` 是一张总表，产物只带走其中一部分文件；`removeScripts`
 * 靠人记着维护，每加一个仓库专属脚本就得同步一条，漏了就会在产物里留一个跑起来
 * 报 `Cannot find module` 的命令（`deps:check`、`minimal:check` 都这么漏过）。这里
 * 直接按"命令里提到的 `node scripts/xxx.mjs` 是否存在"兜底，比维护清单可靠。
 *
 * 还要清理引用链：`check` 这类聚合脚本写成 `a && pnpm run b && pnpm run c`，
 * 删掉 `b` 之后聚合脚本仍会去调它而失败。所以第二遍把这类片段摘掉。
 *
 * 只处理 `node <相对路径>` 这一种形态：`pnpm run`/`vite`/`oxlint` 等由包管理器与
 * 依赖提供，不需要产物里存在对应文件。
 */
async function dropUnrunnableScripts(target, scripts) {
  for (const [name, command] of Object.entries(scripts)) {
    const match = /^node\s+(scripts\/[\w./-]+\.mjs)$/u.exec(
      String(command).trim(),
    );
    if (!match) continue;
    if (await exists(join(target, match[1]))) continue;
    delete scripts[name];
    console.log(`  - 移除产物中不可运行的脚本 ${name}（缺 ${match[1]}）`);
  }
  // 第二遍：把聚合脚本里对"已不存在的脚本"的调用摘掉。
  // 依据是"最终 scripts 里有没有这个名字"，这样 `removeScripts` 显式删掉的脚本
  // 也能被一并清理，不必两处清单同步。
  for (const [name, command] of Object.entries(scripts)) {
    const segments = String(command).split(' && ');
    const kept = segments.filter((segment) => {
      const reference = /^pnpm run ([\w:-]+)$/u.exec(segment.trim());
      return !reference || reference[1] in scripts;
    });
    if (kept.length === segments.length) continue;
    scripts[name] = kept.join(' && ');
    console.log(`  - 脚本 ${name} 不再调用已移除的命令`);
  }
}

/** @param {string} command @param {string[]} args @param {string} cwd */
function run(command, args, cwd) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit' });
    child.on('error', rejectPromise);
    child.on('close', (code) => {
      if (code === 0) resolvePromise(undefined);
      else
        rejectPromise(new Error(`${command} ${args.join(' ')} 退出码 ${code}`));
    });
  });
}

/** 模板仓库的默认远端（生成产物里 upstream 指向它）。 */
const DEFAULT_TEMPLATE_URL = 'https://github.com/LLiuHuan/qin-template.git';
const METADATA_FILE = '.qin-template.json';

/**
 * 与 git 交互：默认失败即抛错，`allowFailure` 时返回结果给调用方判断。
 *
 * @param {string[]} args git 子命令参数
 * @param {string} cwd 运行目录
 * @param {{ allowFailure?: boolean, env?: NodeJS.ProcessEnv }} [options]
 */
function gitRun(args, cwd, { allowFailure = false, env } = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn('git', args, {
      cwd,
      env: env ? { ...process.env, ...env } : process.env,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', (error) => {
      if (allowFailure) {
        resolvePromise({ code: 1, stderr: String(error), stdout: '' });
        return;
      }
      rejectPromise(error);
    });
    child.on('close', (code) => {
      if (code !== 0 && !allowFailure) {
        rejectPromise(
          new Error(
            `git ${args.join(' ')} 失败（退出码 ${code}）：${stderr.trim()}`,
          ),
        );
        return;
      }
      resolvePromise({ code, stderr: stderr.trim(), stdout: stdout.trim() });
    });
  });
}

/** 读取模板自身的版本信息，写进产物的 .qin-template.json。 */
async function readTemplateSnapshot(templateUrl) {
  const manifest = JSON.parse(
    await readFile(join(TEMPLATE_ROOT, 'package.json'), 'utf8'),
  );
  const gitDir = await gitRun(['rev-parse', '--git-dir'], TEMPLATE_ROOT, {
    allowFailure: true,
  });
  // 从 npm 包装出来的模板没有 .git：用「包名@版本」当基线标识，git 历史稍后合成。
  if (gitDir.code !== 0) {
    const repoField =
      typeof manifest.repository === 'string'
        ? manifest.repository
        : manifest.repository?.url;
    const repository =
      templateUrl ||
      (repoField ? repoField.replace(/^git\+/, '') : DEFAULT_TEMPLATE_URL);
    return {
      branch: '',
      commit: '',
      describe: '',
      name: manifest.name,
      ref: `${manifest.name}@${manifest.version}`,
      repository,
      synthetic: true,
      version: manifest.version,
    };
  }
  const [describe, sha, branch, origin] = await Promise.all([
    gitRun(['describe', '--tags', '--always', 'HEAD'], TEMPLATE_ROOT, {
      allowFailure: true,
    }),
    gitRun(['rev-parse', '--short', 'HEAD'], TEMPLATE_ROOT, {
      allowFailure: true,
    }),
    gitRun(['branch', '--show-current'], TEMPLATE_ROOT, { allowFailure: true }),
    gitRun(['remote', 'get-url', 'origin'], TEMPLATE_ROOT, {
      allowFailure: true,
    }),
  ]);
  const repository =
    templateUrl ||
    (origin.code === 0 && origin.stdout ? origin.stdout : DEFAULT_TEMPLATE_URL);
  const branchName = branch.stdout || 'master';
  const commit = sha.stdout || 'unknown';
  return {
    branch: branchName,
    commit,
    describe: describe.stdout || '',
    name: manifest.name,
    ref: `${branchName}@${commit}`,
    repository,
    version: manifest.version,
  };
}

/** 新仓库没有 git 身份时（例如容器里）补一个局部身份，避免 commit 直接失败。 */
async function ensureGitIdentity(cwd) {
  const identity = await gitRun(['var', 'GIT_COMMITTER_IDENT'], cwd, {
    allowFailure: true,
  });
  if (identity.code === 0) return;
  await gitRun(['config', 'user.name', 'qin-admin-template'], cwd);
  await gitRun(['config', 'user.email', 'noreply@qin-admin.local'], cwd);
}

/**
 * 建立可升级的 git 历史：
 *   commit A = 模板仓库的那个提交（用本地仓库当临时 remote fetch 过来，离线可用）
 *   commit B = 剪枝/替换后的项目（由调用方提交）
 * 这样以后 `git merge upstream/<branch>` 的 merge base 就是模板的真实提交。
 */
async function bootstrapGitHistory(target, snapshot) {
  await mkdir(target, { recursive: true });
  const init = await gitRun(['init', '-b', 'main'], target, {
    allowFailure: true,
  });
  if (init.code !== 0) {
    await gitRun(['init'], target);
    await gitRun(['symbolic-ref', 'HEAD', 'refs/heads/main'], target);
  }
  await ensureGitIdentity(target);

  let baseCommit = '';
  if (snapshot.synthetic) {
    // 模板来自 npm 包（没有 .git）：用包里的文件合成一个「基线提交」，
    // 之后离线升级的 vendor 提交以它为父，三方合并照样有共同祖先。
    baseCommit = await commitTemplateTree(target, snapshot);
  } else {
    const addRemote = await gitRun(
      ['remote', 'add', 'template-source', TEMPLATE_ROOT],
      target,
      { allowFailure: true },
    );
    if (addRemote.code !== 0) return null;
    const fetch = await gitRun(
      ['fetch', 'template-source', snapshot.branch],
      target,
      { allowFailure: true },
    );
    await gitRun(['remote', 'remove', 'template-source'], target, {
      allowFailure: true,
    });
    if (fetch.code !== 0) return null;
    await gitRun(['reset', '--hard', 'FETCH_HEAD'], target);
    baseCommit = (await gitRun(['rev-parse', 'HEAD'], target)).stdout;
  }

  const head = await gitRun(['rev-parse', 'HEAD'], target, {
    allowFailure: true,
  });
  if (head.code === 0) baseCommit = head.stdout;

  await gitRun(['remote', 'add', 'upstream', snapshot.repository], target, {
    allowFailure: true,
  });
  return { baseCommit };
}

/** 把模板目录的文件树写成一个提交（不依赖模板自身的 git），返回提交 sha。 */
async function commitTemplateTree(target, snapshot) {
  const indexDirectory = await mkdtemp(join(tmpdir(), 'qin-template-index-'));
  const env = {
    GIT_DIR: join(target, '.git'),
    GIT_INDEX_FILE: join(indexDirectory, 'index'),
  };
  await gitRun(['add', '-A', '-f', '.'], TEMPLATE_ROOT, { env });
  const tree = await gitRun(['write-tree'], TEMPLATE_ROOT, { env });
  const commit = await gitRun(
    ['commit-tree', tree.stdout, '-m', `chore(template): ${snapshot.ref}`],
    TEMPLATE_ROOT,
    { env },
  );
  await gitRun(['reset', '--hard', commit.stdout], target);
  await rm(indexDirectory, { force: true, recursive: true });
  return commit.stdout;
}

/** 基线提交里带着仓库自用文件（docs/templates/ARCHITECTURE.md 等），产物里要删掉。 */
async function removeRepositoryOnlyFiles(target) {
  for (const entry of ALWAYS_EXCLUDE) {
    if (entry === '.git') continue;
    const absolute = join(target, entry);
    if (await exists(absolute))
      await rm(absolute, { force: true, recursive: true });
  }
}

async function commitAll(target, message) {
  await gitRun(['add', '-A'], target);
  const result = await gitRun(
    ['commit', '--no-verify', '-m', message],
    target,
    {
      allowFailure: true,
    },
  );
  if (result.code !== 0) {
    throw new Error(`git commit 失败：${result.stderr}`);
  }
}

async function writeMetadata(target, metadata) {
  await writeFile(
    join(target, METADATA_FILE),
    `${JSON.stringify(metadata, null, 2)}\n`,
  );
}

/** 把 source 的目录内容镜像到 destination：先覆盖复制，再删掉 source 里没有的条目。 */
async function mirrorTree(source, destination, root = '') {
  const entries = await readdir(join(source, root), { withFileTypes: true });
  for (const entry of entries) {
    const relativePath = join(root, entry.name);
    if (relativePath === '.git' || relativePath.startsWith('.git/')) continue;
    const targetPath = join(destination, relativePath);
    if (entry.isDirectory()) {
      await mkdir(targetPath, { recursive: true });
      await mirrorTree(source, destination, relativePath);
    } else {
      await cp(join(source, relativePath), targetPath, { force: true });
    }
  }
}

async function pruneExtraEntries(destination, source, root = '') {
  const entries = await readdir(join(destination, root), {
    withFileTypes: true,
  });
  for (const entry of entries) {
    const relativePath = join(root, entry.name);
    if (relativePath === '.git' || relativePath.startsWith('.git/')) continue;
    if (!(await exists(join(source, relativePath)))) {
      await rm(join(destination, relativePath), {
        force: true,
        recursive: true,
      });
      continue;
    }
    if (entry.isDirectory())
      await pruneExtraEntries(destination, source, relativePath);
  }
}

/** 给"生成器改造成可升级之前"创建的项目补一份 git 升级基线（--adopt）。 */
async function adoptExistingProject(target, options) {
  const withBackup = `${target}.before-adopt`;
  if (await exists(withBackup)) {
    await rm(withBackup, { force: true, recursive: true });
  }
  await cp(target, withBackup, {
    dereference: true,
    filter: (source) => {
      const relativePath = relative(target, source).replaceAll('\\', '/');
      if (!relativePath) return true;
      return (
        !ALWAYS_EXCLUDE.includes(relativePath) &&
        !relativePath.startsWith('.git/') &&
        relativePath !== 'node_modules' &&
        !relativePath.startsWith('node_modules/')
      );
    },
    recursive: true,
  });
  console.log(`  + 已备份到 ${withBackup}`);

  console.log('  · 正在把模板快照检出到临时目录…');
  console.log(`  · 用现有文件重建历史（旧项目内容放在快照之后的提交里）`);

  // 目标目录清空重建：git init 在脏目录里无法 checkout 模板树。
  for (const entry of await readdir(target)) {
    await rm(join(target, entry), { force: true, recursive: true });
  }

  const snapshot = await readTemplateSnapshot(options.templateUrl);
  const bootstrapped = await bootstrapGitHistory(target, snapshot);
  if (!bootstrapped) {
    throw new Error(
      '无法从模板仓库建立 git 基线：请确认模板目录里有 git 工作区，或用包模式（无 .git）重试。',
    );
  }
  await removeRepositoryOnlyFiles(target);
  await mirrorTree(withBackup, target);
  await pruneExtraEntries(target, withBackup);

  const packageManifest = JSON.parse(
    await readFile(join(target, 'package.json'), 'utf8'),
  );
  // 依赖名 → 模板目录名；认不出来时按 shadcn（外壳默认库）处理。
  const UI_BY_DEPENDENCY = {
    'ant-design-vue': 'antd',
    'antdv-next': 'antdv-next',
    'element-plus': 'element',
    'naive-ui': 'naive',
    'tdesign-vue-next': 'tdesign',
  };
  const detectedUi =
    Object.keys(UI_BY_DEPENDENCY).find(
      (dependency) => packageManifest.dependencies?.[dependency],
    ) ?? '';
  const ui =
    options.ui !== 'shadcn'
      ? options.ui
      : (UI_BY_DEPENDENCY[detectedUi] ?? 'shadcn');
  await writeMetadata(target, {
    api: options.api,
    generatedAt: new Date().toISOString(),
    overrides: [],
    packageManager: options.pm,
    ref: snapshot.ref,
    templateCommit: bootstrapped.baseCommit,
    repository: snapshot.repository,
    template: snapshot.name,
    ui,
    version: snapshot.version,
    adopted: true,
  });
  await commitAll(
    target,
    `chore: 现有项目接入模板升级基线（${snapshot.name}@${snapshot.commit}）`,
  );
  console.log(
    '\n完成。之后用 `pnpm run upgrade --check` 查看模板更新，`pnpm run upgrade` 合并。',
  );
}

async function main() {
  const { name, options } = parseArguments(process.argv.slice(2));
  if (options.templateDir) {
    const resolved = setTemplateRoot(options.templateDir);
    if (!(await exists(join(resolved, 'templates')))) {
      console.error(
        `--template-dir 不是模板目录（缺少 templates/）：${resolved}`,
      );
      process.exitCode = 1;
      return;
    }
  }

  if (!name) {
    console.error(
      `用法：npm create qin-admin@latest <项目名> -- --ui <${(await listSupportedUi()).join('|')}> [--api <${(await listSupportedApi()).join('|')}>] [--pm pnpm] [--no-install] [--verify] [--dry-run]`,
    );
    process.exitCode = 1;
    return;
  }
  const supportedUi = await listSupportedUi();
  if (!supportedUi.includes(options.ui)) {
    console.error(
      `不支持的 UI 库：${options.ui}（可选：${supportedUi.join(' / ')}）`,
    );
    process.exitCode = 1;
    return;
  }

  const supportedApi = await listSupportedApi();
  if (!supportedApi.includes(options.api)) {
    console.error(
      `不支持的后端语言：${options.api}（可选：${supportedApi.join(' / ')}）`,
    );
    process.exitCode = 1;
    return;
  }

  const target = resolve(process.cwd(), name);

  if (options.adopt) {
    if (!(await exists(target))) {
      console.error(`--adopt 需要目标目录已存在：${target}`);
      process.exitCode = 1;
      return;
    }
    console.log(`\n给已有项目补模板升级基线：${target}\n`);
    await adoptExistingProject(target, options);
    return;
  }

  if ((await exists(target)) && !options.force) {
    console.error(`目标目录已存在：${target}（加 --force 覆盖）`);
    process.exitCode = 1;
    return;
  }

  // 产物放在模板仓库内部会让 copyTemplate 递归复制自己（ERR_FS_CP_EINVAL），直接拦住。
  if (
    !options.adopt &&
    (target.startsWith(`${REPO_ROOT}/`) ||
      target.startsWith(`${TEMPLATE_ROOT}/`))
  ) {
    console.error(
      `不要生成到模板仓库内部：${target}\n换个目录，例如 ../my-admin 或 /tmp/my-admin。`,
    );
    process.exitCode = 1;
    return;
  }

  const manifest = await readManifestChain(options.ui);
  if (manifest === null) {
    console.error(
      `templates/${options.ui}/manifest.json 不存在：该库的生成清单还没准备好。`,
    );
    process.exitCode = 1;
    return;
  }

  // 后端语言层叠加在 UI 层之后：它只覆盖接口契约相关的东西（登录调用、环境变量、文档），
  // 后续新增 java / node 时同样只加目录。
  const apiManifest = await readApiManifest(options.api);
  if (apiManifest === null) {
    console.error(
      `templates/api/${options.api}/manifest.json 不存在：该后端语言的清单还没准备好。`,
    );
    process.exitCode = 1;
    return;
  }
  manifest.remove.push(...apiManifest.remove);
  manifest.fileRoots.push(...apiManifest.fileRoots);
  manifest.replacements.push(...apiManifest.replacements);
  manifest.packageJsonPatch = {
    ...apiManifest.packageJsonPatch,
    ...manifest.packageJsonPatch,
    dependencies: {
      ...apiManifest.packageJsonPatch.dependencies,
      ...manifest.packageJsonPatch.dependencies,
    },
    scripts: {
      ...apiManifest.packageJsonPatch.scripts,
      ...manifest.packageJsonPatch.scripts,
    },
  };

  console.log(
    `\n生成 ${projectNameOf(name)}（UI 库：${options.ui}，后端：${apiManifest.label}）→ ${target}\n`,
  );

  if (options.dryRun) {
    console.log(`剪枝（${manifest.remove.length} 项，--dry-run 不执行）：`);
    for (const path of manifest.remove) console.log(`  - ${path}`);
    console.log(
      '文件覆盖：',
      manifest.fileRoots.map((root) => relative(REPO_ROOT, root)).join(' → '),
    );
    console.log(
      '文本替换：',
      manifest.replacements.map((item) => item.file).join(', '),
    );
    if (Object.keys(manifest.packageJsonPatch.dependencies).length > 0) {
      console.log(
        '依赖注入：',
        JSON.stringify(manifest.packageJsonPatch.dependencies),
      );
    }
    console.log('\n--dry-run 结束，未写入磁盘。');
    return;
  }

  const snapshot = await readTemplateSnapshot(options.templateUrl);
  await mkdir(dirname(target), { recursive: true });

  let gitBase = false;
  let baseCommit = snapshot.commit;
  if (options.git) {
    const bootstrapped = await bootstrapGitHistory(target, snapshot);
    gitBase = Boolean(bootstrapped);
    if (bootstrapped?.baseCommit) baseCommit = bootstrapped.baseCommit;
    if (gitBase) {
      console.log(
        `  + git 基线：已导入模板提交 ${baseCommit.slice(0, 7)}（${snapshot.ref}，upstream → ${snapshot.repository}）`,
      );
    }
  }
  await removeRepositoryOnlyFiles(target);
  await copyTemplate(target);
  await restorePackageLockfile(target);
  console.log(
    gitBase ? '  + 复制模板工作区文件' : '  + 复制模板（未建立 git 历史）',
  );
  await removePaths(target, manifest.remove);
  const overrides = [];
  for (const root of manifest.fileRoots) {
    if (!(await exists(root))) continue;
    overrides.push(...(await listFiles(root)));
    await copyOverrides(root, target);
  }
  console.log(`  + 覆盖 ${manifest.fileRoots.length} 层模板文件`);
  await applyReplacements(target, manifest.replacements, {
    projectName: projectNameOf(name),
    uiLibrary: options.ui,
  });
  // 注入的依赖（naive-ui / element-plus / antd…）留到 install 阶段用 `<pm> add` 装：
  // 直接改 package.json 会让 pnpm 认为 lockfile 过期，从而把所有 `^` 依赖一起升到最新，
  // 产物于是跑在新版本工具上（历史上就因此被新版 oxlint 的新规则绊到过）。
  const injectedDependencies = manifest.packageJsonPatch.dependencies ?? {};
  const deferDependencies =
    options.install && Object.keys(injectedDependencies).length > 0;
  const packagePatch = deferDependencies
    ? { ...manifest.packageJsonPatch, dependencies: {} }
    : manifest.packageJsonPatch;
  if (
    Object.keys(packagePatch).length > 0 &&
    !(
      Object.keys(packagePatch).length === 1 &&
      'dependencies' in packagePatch &&
      Object.keys(packagePatch.dependencies ?? {}).length === 0
    )
  ) {
    await mergePackageJson(target, packagePatch);
  }
  // 不安装依赖时给不出与 package.json 匹配的 lockfile，留着旧的只会让 `pnpm install` 重新解析全量依赖，
  // 不如直接删掉，让第一次 install 生成自洽的锁。
  if (!options.install) {
    for (const lockfile of [
      'pnpm-lock.yaml',
      'package-lock.json',
      'yarn.lock',
    ]) {
      await rm(join(target, lockfile), { force: true });
    }
  }
  await mergePackageJson(target, {
    name: projectPackageName(name),
    qinAdmin: { template: options.ui },
  });

  const metadata = {
    generatedAt: new Date().toISOString(),
    packageManager: options.pm,
    pruned: manifest.remove,
    // 这些文件的内容来自模板的 files/ 覆盖层，升级时发生冲突应「保留本地」，而不是采用模板仓库里的同名文件。
    overrides: [...new Set(overrides)].toSorted((left, right) =>
      left.localeCompare(right),
    ),
    ref: snapshot.ref,
    // 离线升级（--from-package）要用它当三方合并的共同祖先（包模式是合成提交）。
    templateCommit: baseCommit,
    replacements: manifest.replacements.map((item) => item.file),
    repository: snapshot.repository,
    api: options.api,
    template: snapshot.name,
    ui: options.ui,
    version: snapshot.version,
  };
  await writeMetadata(target, metadata);

  if (gitBase) {
    await commitAll(
      target,
      `feat: 初始化 ${projectNameOf(name)}（${snapshot.ref}，ui: ${options.ui}）`,
    );
    console.log(
      '  + git 提交：剪枝后的项目（之后用 `pnpm run upgrade` 跟进模板更新）',
    );
  } else if (options.git) {
    console.log(
      '  ! 未能建立 git 历史（不在模板 git 工作区/git 不可用）；可之后用 --adopt 补上',
    );
  }

  if (options.install) {
    console.log(`\n安装依赖（${options.pm} install）…`);
    /** @type {{ command: string, args: string[] }} */
    const installCommand =
      options.pm === 'pnpm'
        ? { args: ['install'], command: 'pnpm' }
        : options.pm === 'yarn'
          ? { args: [], command: 'yarn' }
          : { args: ['install'], command: 'npm' };
    await run(installCommand.command, installCommand.args, target);

    const addedDependencies = Object.entries(injectedDependencies).map(
      ([depName, depVersion]) => `${depName}@${depVersion}`,
    );
    if (addedDependencies.length > 0) {
      console.log(`\n注入 UI 库依赖（${options.pm} add）…`);
      await run(options.pm, ['add', ...addedDependencies], target);
      if (gitBase) {
        // 依赖与 lockfile 是初始化的一部分，折回初始化提交，保持一条干净的历史。
        await gitRun(['add', '-A'], target);
        await gitRun(
          ['commit', '--amend', '--no-edit', '--no-verify'],
          target,
          {
            allowFailure: true,
          },
        );
      }
    }
  }

  if (options.verify) {
    console.log('\n校验产物（typecheck + build）…');
    await run(options.pm, ['run', 'typecheck'], target);
    await run(options.pm, ['run', 'build'], target);
  }

  const upgradeHint = gitBase
    ? `\n模板更新后：${options.pm} run upgrade --check（先看）→ ${options.pm} run upgrade（合并）\n`
    : '';
  console.log(
    `\n完成。\n  cd ${projectNameOf(name)}\n  ${options.pm} dev\n${upgradeHint}`,
  );
}

await main();
