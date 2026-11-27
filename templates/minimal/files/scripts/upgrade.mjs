#!/usr/bin/env node
/**
 * 把模板的新版本合并进当前项目（见 ARCHITECTURE.md §5.6 / §5.7）。
 *
 *   pnpm run upgrade                  # 从 upstream remote 拉取并三方合并（需要能访问模板仓库）
 *   pnpm run upgrade --check          # 只列出有哪些新提交，不改工作区
 *   pnpm run upgrade --tag v1.2.0     # 合并到指定 tag
 *   pnpm run upgrade --branch main    # 合并指定分支
 *
 *   pnpm run upgrade --from-package   # 离线/按版本升级：用已安装的 qin-admin-template 包做三方合并
 *   pnpm run upgrade --from-package --package-dir ../some/node_modules/qin-admin-template
 *   pnpm run upgrade --self-update    # 只把 scripts/upgrade.mjs 换成模板包里的最新版
 *
 * 前提：项目由 `pnpm run create` 生成（存在 .qin-template.json，且带 git 基线提交），
 * 工作区干净。合并冲突不做"智能"处理，只自动恢复"生成时已剪掉的文件"。
 */

import { spawn } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

const PROJECT_ROOT = process.cwd();
const METADATA_FILE = join(PROJECT_ROOT, '.qin-template.json');
const TEMPLATE_PACKAGE_NAME = 'qin-admin-template';

/**
 * 这些路径属于「模板仓库自身」，生成的项目里没有它们。
 * 模板树本身要完整保留（否则三方合并的 base 对不上），但合并结束后必须清理掉，
 * 否则模板新增的 docs/、templates/ 文件会被合并进业务项目。
 */
const REPOSITORY_ONLY_PATHS = [
  'ARCHITECTURE.md',
  'AGENTS.md',
  'docs',
  'templates',
  'scripts/create',
  'scripts/check-products.mjs',
  '.github',
  '.history',
  '.tmp',
  'node_modules',
  'dist',
  'dist-ssr',
  'output',
  'playwright-report',
  'test-results',
  'visual',
];

function git(
  args,
  { allowFailure = false, cwd = PROJECT_ROOT, env = {} } = {},
) {
  return new Promise((resolvePromise) => {
    const child = spawn('git', args, { cwd, env: { ...process.env, ...env } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', (error) => {
      if (!allowFailure) throw error;
      resolvePromise({ code: 1, stderr: String(error), stdout: '' });
    });
    child.on('close', (code) => {
      if (code !== 0 && !allowFailure) {
        throw new Error(
          `git ${args.join(' ')} 失败（退出码 ${code}）：${stderr.trim()}`,
        );
      }
      resolvePromise({ code, stdout: stdout.trim(), stderr: stderr.trim() });
    });
  });
}

async function existsInCommit(path, commit) {
  if (!commit) return false;
  const result = await git(['cat-file', '-e', `${commit}:${path}`], {
    allowFailure: true,
  });
  return result.code === 0;
}

function parseArguments(argv) {
  const options = {
    branch: '',
    check: false,
    fromPackage: false,
    packageDir: '',
    selfUpdate: false,
    tag: '',
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--') continue;
    if (argument === '--check') {
      options.check = true;
      continue;
    }
    if (argument === '--from-package') {
      options.fromPackage = true;
      continue;
    }
    if (argument === '--self-update') {
      options.selfUpdate = true;
      continue;
    }
    const [flag, inlineValue] = argument.split('=');
    const value = inlineValue ?? argv[index + 1];
    if (flag === '--tag' || flag === '--branch' || flag === '--package-dir') {
      if (flag === '--tag') options.tag = value;
      else if (flag === '--branch') options.branch = value;
      else options.packageDir = value;
      if (inlineValue === undefined) index += 1;
      continue;
    }
    throw new Error(`未知参数：${argument}`);
  }
  return options;
}

async function readMetadata() {
  try {
    return JSON.parse(await readFile(METADATA_FILE, 'utf8'));
  } catch {
    return null;
  }
}

async function writeMetadata(metadata) {
  await writeFile(METADATA_FILE, `${JSON.stringify(metadata, null, 2)}\n`);
}

async function assertReady(metadata) {
  const insideRepo = await git(['rev-parse', '--is-inside-work-tree'], {
    allowFailure: true,
  });
  if (insideRepo.code !== 0 || insideRepo.stdout !== 'true') {
    throw new Error(
      '当前目录不是 git 仓库。升级依赖 git 的三方合并：请先 git init 并提交现有代码。',
    );
  }
  const status = await git(['status', '--porcelain']);
  if (status.stdout) {
    throw new Error(`工作区不干净，先提交或暂存改动再升级：\n${status.stdout}`);
  }
  if (!metadata.templateCommit && !metadata.adopted) {
    throw new Error(
      '缺少模板基线提交（.qin-template.json 里没有 templateCommit）。\n' +
        '这个项目可能是旧版生成器创建的：在模板仓库里重跑 `node scripts/create/index.mjs <目录> --adopt` 重建基线，' +
        '或直接在项目里 git remote add upstream <模板仓库> 后走 git 方式。',
    );
  }
}

/**
 * 处理升级时的三类"已知"冲突，剩下的交给人工：
 *   1. 模板覆盖层生成的文件（overrides）→ 以本地为准；
 *   2. 生成时已剪掉的路径（pruned）→ 保持删除；
 *   3. 模板包里没有该文件（npm 不打包 .gitignore 之类）但本地有 → 保留本地。
 */
async function resolveKnownConflicts(metadata, targetCommit) {
  const conflicted = (
    await git(['diff', '--name-only', '--diff-filter=U'], {
      allowFailure: true,
    })
  ).stdout
    .split('\n')
    .filter(Boolean);
  const pruned = metadata.pruned ?? [];
  // 覆盖层文件（模板 files/ 里生成的那份）升级时以本地为准：它是按目标 UI 库定制的，
  // 模板仓库里的同名文件只是数据源，不该覆盖项目里的实现。
  const overrides = new Set(metadata.overrides ?? []);
  const kept = conflicted.filter((file) => overrides.has(file));
  if (kept.length > 0) {
    console.log('\n这些文件由模板覆盖层生成，保留本地实现：');
  }
  for (const file of kept) {
    await git(['checkout', '--ours', '--', file], { allowFailure: true });
    await git(['add', '--', file], { allowFailure: true });
    console.log(`  - ${file}`);
  }
  const autoResolved = conflicted.filter(
    (file) =>
      !overrides.has(file) &&
      pruned.some((entry) => file === entry || file.startsWith(`${entry}/`)),
  );

  // npm 发布时会丢掉 .gitignore 之类文件，模板包里没有、但项目里必须保留。
  // 注意 existsInCommit 是异步的，必须 await（用 filter 会拿到 Promise 恒真）。
  const missingInTemplate = [];
  for (const file of conflicted) {
    if (overrides.has(file)) continue;
    if (pruned.some((entry) => file === entry || file.startsWith(`${entry}/`)))
      continue;
    if (!existsSync(join(PROJECT_ROOT, file))) continue;
    if (await existsInCommit(file, targetCommit)) continue;
    missingInTemplate.push(file);
  }
  if (autoResolved.length > 0) {
    console.log('\n这些文件在生成时已被剪掉，按"保持删除"自动解决：');
  }
  for (const file of autoResolved) {
    await git(['rm', '-r', '--force', '--ignore-unmatch', file], {
      allowFailure: true,
    });
    console.log(`  - ${file}`);
  }
  if (missingInTemplate.length > 0) {
    console.log('\n这些文件模板包里没有（npm 发布时被忽略），保留本地：');
  }
  for (const file of missingInTemplate) {
    await git(['checkout', '--ours', '--', file], { allowFailure: true });
    await git(['add', '--', file], { allowFailure: true });
    console.log(`  - ${file}`);
  }

  return (
    await git(['diff', '--name-only', '--diff-filter=U'], {
      allowFailure: true,
    })
  ).stdout
    .split('\n')
    .filter(Boolean);
}

/** 合并后把「只属于模板仓库」的路径从工作区删掉，避免 docs/、templates/ 混进业务项目。 */
async function cleanupRepositoryOnlyPaths() {
  const removed = [];
  for (const path of REPOSITORY_ONLY_PATHS) {
    if (!existsSync(join(PROJECT_ROOT, path))) continue;
    await git(['rm', '-r', '--cached', '--ignore-unmatch', '--quiet', path], {
      allowFailure: true,
    });
    await rm(join(PROJECT_ROOT, path), { force: true, recursive: true });
    removed.push(path);
  }
  if (removed.length > 0) {
    console.log(
      `\n这些是模板仓库自身的路径，已从工作区清理：${removed.join(', ')}`,
    );
    await git(['add', '-A'], { allowFailure: true });
    await git(['commit', '--no-edit', '--no-verify'], { allowFailure: true });
  }
}

async function finishMerge(metadata, beforeHead, targetLabel, nextRef) {
  const changed = await git(['diff', '--name-only', `${beforeHead}..HEAD`]);
  const changedFiles = changed.stdout ? changed.stdout.split('\n') : [];
  const dependencyChanged = changedFiles.some(
    (file) => file === 'package.json' || file.endsWith('pnpm-lock.yaml'),
  );
  const manager = metadata.packageManager || 'pnpm';
  if (dependencyChanged) {
    console.log(
      `\n依赖有变化，请执行：\n  ${manager} install\n然后跑 ${manager} run check 验证。`,
    );
  } else {
    console.log(`\n依赖没有变化，跑一遍门禁确认即可：${manager} run check`);
  }

  const nextMetadata = {
    ...metadata,
    ref: nextRef,
    updatedAt: new Date().toISOString(),
  };
  await writeMetadata(nextMetadata);
  // 基线元数据跟着升级提交一起落库，避免每次升级后工作区都是脏的。
  await git(['add', '--', '.qin-template.json'], { allowFailure: true });
  const metadataCommit = await git(
    [
      'commit',
      '-m',
      `chore: 更新模板升级基线（${nextMetadata.ref}）`,
      '--no-verify',
    ],
    { allowFailure: true },
  );
  console.log(
    `\n${targetLabel} → ${nextMetadata.ref}${metadataCommit.code === 0 ? '（基线已提交）' : '（基线文件待提交）'}`,
  );
}

async function mergeRef(metadata, target, targetLabel, options) {
  const verified = await git(['rev-parse', '--verify', `${target}^{commit}`], {
    allowFailure: true,
  });
  if (verified.code !== 0) {
    console.error(`找不到目标：${target}`);
    process.exitCode = 1;
    return;
  }
  const targetCommit = verified.stdout;

  const incoming = await git([
    'log',
    '--oneline',
    '--no-decorate',
    `HEAD..${target}`,
  ]);
  if (!incoming.stdout) {
    console.log(`\n已经是最新的：${targetLabel} 没有新提交。`);
    return;
  }

  console.log(`\n${targetLabel} 上有这些新提交：\n`);
  console.log(
    incoming.stdout
      .split('\n')
      .map((line) => `  ${line}`)
      .join('\n'),
  );
  console.log('\n本地改动过的文件会走 git 三方合并；冲突文件需要你手动解决。');

  if (options.check) {
    console.log('\n--check：未做任何合并。');
    return;
  }

  const beforeHead = (await git(['rev-parse', 'HEAD'])).stdout;
  console.log(`\n合并 ${targetLabel}…`);
  const merge = await git(['merge', '--no-edit', target], {
    allowFailure: true,
  });
  if (merge.code !== 0) {
    const remaining = await resolveKnownConflicts(metadata, targetCommit);
    if (remaining.length > 0) {
      console.error('\n合并出现冲突，需要手动解决：');
      console.error(remaining.join('\n'));
      console.error(
        '\n下一步：\n' +
          '  1. 编辑上面这些文件（模板改动通常在 "theirs" 一侧）\n' +
          '  2. git add <file> && git merge --continue\n' +
          '  3. 放弃这次升级：git merge --abort\n' +
          `  4. 想看模板里这处怎么写的：git show ${target}:<path>`,
      );
      process.exitCode = 1;
      return;
    }
    const commitMerge = await git(['commit', '--no-edit', '--no-verify'], {
      allowFailure: true,
    });
    if (commitMerge.code !== 0) {
      console.error('\n冲突已清理但提交失败：');
      console.error(commitMerge.stderr || merge.stderr);
      process.exitCode = 1;
      return;
    }
    console.log('全部冲突都在剪枝范围内，合并已完成。');
  }

  await finishMerge(
    metadata,
    beforeHead,
    targetLabel,
    `${targetLabel}@${(await git(['rev-parse', '--short', 'HEAD'])).stdout}`,
  );
}

/** upstream remote 的默认分支：优先 refs/remotes/upstream/HEAD，退化到 metadata 里记录的分支。 */
async function resolveDefaultBranch(metadata) {
  const head = await git(
    ['symbolic-ref', '--quiet', '--short', 'refs/remotes/upstream/HEAD'],
    { allowFailure: true },
  );
  if (head.code === 0 && head.stdout)
    return head.stdout.replace('upstream/', '');
  return metadata?.ref?.split('@')[0] || 'master';
}

/** 找出模板包目录：显式 --package-dir > 当前项目 node_modules > 报错。 */
async function resolvePackageDir(options) {
  const candidates = [
    options.packageDir,
    join(PROJECT_ROOT, 'node_modules', TEMPLATE_PACKAGE_NAME),
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(join(candidate, 'package.json'))) return candidate;
  }
  throw new Error(
    `找不到模板包。先安装一个版本：\n  pnpm add -D ${TEMPLATE_PACKAGE_NAME}@<版本>\n` +
      '或用 --package-dir 指向已有的包目录。',
  );
}

/**
 * 把模板包目录的内容做成一个「只有 tree 的提交」，父提交是上一次的模板基线。
 * 这样即使拿不到远端仓库，git 也仍然能做三方合并（因为两棵模板树有共同祖先）。
 */
async function buildPackageCommit(metadata, packageDir) {
  const parent = metadata.templateCommit;
  if (!parent) {
    throw new Error(
      'metadata 里没有 templateCommit，无法建立离线合并的祖先链。',
    );
  }
  const parentExists = await git(
    ['rev-parse', '--verify', `${parent}^{commit}`],
    { allowFailure: true },
  );
  if (parentExists.code !== 0) {
    throw new Error(
      `基线提交 ${parent} 在当前仓库里不存在（可能没带上 git 历史）。`,
    );
  }

  const gitDir = (await git(['rev-parse', '--absolute-git-dir'])).stdout;
  const indexFile = join(
    await mkdtemp(join(tmpdir(), 'qin-upgrade-index-')),
    'index',
  );
  const gitEnv = { GIT_DIR: gitDir, GIT_INDEX_FILE: indexFile };

  // 用模板包目录当工作树，只写临时 index，不碰当前项目的暂存区。
  await git(['add', '-A', '-f', '.'], { cwd: packageDir, env: gitEnv });

  // 依赖清单不参与自动合并：把 tree 里的 package.json / lockfile 换成项目当前的内容，
  // 这样三方合并时这两条路径算「双方都没改」，不会每次升级都冲突；
  // 模板新增/升级的依赖由 reportDependencyDiff 打印出来人工确认。
  for (const file of ['package.json', 'pnpm-lock.yaml']) {
    const localPath = join(PROJECT_ROOT, file);
    if (!existsSync(localPath)) continue;
    const blob = (await git(['hash-object', '-w', localPath], { env: gitEnv }))
      .stdout;
    await git(
      ['update-index', '--add', '--cacheinfo', `100644,${blob},${file}`],
      { cwd: packageDir, env: gitEnv, allowFailure: true },
    );
  }

  const tree = (await git(['write-tree'], { cwd: packageDir, env: gitEnv }))
    .stdout;

  const version = JSON.parse(
    await readFile(join(packageDir, 'package.json'), 'utf8'),
  ).version;
  const message = `chore(template): 同步 ${TEMPLATE_PACKAGE_NAME}@${version}`;
  const commit = (
    await git(['commit-tree', tree, '-p', parent, '-m', message], {
      env: gitEnv,
    })
  ).stdout;

  return { commit, version };
}

/** 模板包与当前项目的依赖差异，合并后打印给人看（依赖不参与自动合并）。 */
async function reportDependencyDiff(packageDir) {
  const templatePackage = JSON.parse(
    await readFile(join(packageDir, 'package.json'), 'utf8'),
  );
  const projectPackage = JSON.parse(
    await readFile(join(PROJECT_ROOT, 'package.json'), 'utf8'),
  );
  const sections = ['dependencies', 'devDependencies'];
  const missing = [];
  for (const section of sections) {
    for (const [name, range] of Object.entries(
      templatePackage[section] ?? {},
    )) {
      if (!projectPackage[section]?.[name]) missing.push(`${name}@${range}`);
    }
  }
  if (missing.length === 0) return;
  console.log('\n模板里有而当前项目没有的依赖（需要的话手动安装）：');
  console.log(missing.map((entry) => `  - ${entry}`).join('\n'));
}

/** 只把升级脚本自身换成模板包里的最新版（升级脚本无法通过合并自我更新）。 */
async function selfUpdate(packageDir) {
  const source = join(
    packageDir,
    'templates/minimal/files/scripts/upgrade.mjs',
  );
  if (!existsSync(source)) {
    console.error(
      `模板包里没有 scripts/upgrade.mjs（${source}）。确认 qin-admin-template 版本足够新。`,
    );
    process.exitCode = 1;
    return;
  }
  const target = join(PROJECT_ROOT, 'scripts/upgrade.mjs');
  await cp(source, target);
  console.log(`已更新 scripts/upgrade.mjs（来自 ${packageDir}）。`);
  console.log('把它一起提交：git add scripts/upgrade.mjs && git commit');
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const metadata = await readMetadata();

  if (!metadata) {
    console.error(
      '.qin-template.json 不存在：这个项目不是用模板生成器创建的（或元数据被删了），无法按模板升级。',
    );
    process.exitCode = 1;
    return;
  }

  if (options.selfUpdate) {
    await selfUpdate(await resolvePackageDir(options));
    return;
  }

  if (options.fromPackage) {
    const packageDir = await resolvePackageDir(options);
    const templatePackage = JSON.parse(
      await readFile(join(packageDir, 'package.json'), 'utf8'),
    );
    console.log(`模板包：${packageDir}（${templatePackage.version}）`);
    console.log(
      `当前基线：${metadata.ref}（生成于 ${metadata.generatedAt}，UI 库：${metadata.ui}）`,
    );
    await assertReady(metadata);
    await reportDependencyDiff(packageDir);

    const { commit, version } = await buildPackageCommit(metadata, packageDir);
    console.log(`\n模板包提交：${commit.slice(0, 7)}（${version}）`);
    const beforeHead = (await git(['rev-parse', 'HEAD'])).stdout;
    const merge = await git(['merge', '--no-edit', commit], {
      allowFailure: true,
    });
    if (merge.code !== 0) {
      const remaining = await resolveKnownConflicts(metadata, commit);
      if (remaining.length > 0) {
        console.error('\n合并出现冲突，需要手动解决：');
        console.error(remaining.join('\n'));
        console.error(
          '\n下一步：\n' +
            '  1. 编辑上面这些文件（模板改动通常在 "theirs" 一侧）\n' +
            '  2. git add <file> && git merge --continue\n' +
            '  3. 放弃这次升级：git merge --abort\n' +
            `  4. 看模板里的写法：git show ${commit}:<path>`,
        );
        process.exitCode = 1;
        return;
      }
      console.log('全部冲突都在剪枝范围内，合并已完成。');
    }

    await cleanupRepositoryOnlyPaths();
    await reportDependencyDiff(packageDir);
    await finishMerge(
      { ...metadata, templateCommit: commit },
      beforeHead,
      TEMPLATE_PACKAGE_NAME,
      `${TEMPLATE_PACKAGE_NAME}@${version}`,
    );
    return;
  }

  await assertReady(metadata);
  const upstream = await git(['remote', 'get-url', 'upstream'], {
    allowFailure: true,
  });
  if (upstream.code !== 0) {
    console.error(
      `没有 upstream remote。请先执行：\n  git remote add upstream ${metadata.repository}\n` +
        '或者用离线方式：pnpm run upgrade --from-package',
    );
    process.exitCode = 1;
    return;
  }

  console.log(`模板仓库：${upstream.stdout}`);
  console.log(
    `当前基线：${metadata.ref}（生成于 ${metadata.generatedAt}，UI 库：${metadata.ui}）`,
  );
  console.log('拉取远端 refs…');
  await git(['fetch', 'upstream', '--tags', '--prune']);

  const target = options.tag
    ? options.tag
    : `upstream/${options.branch || (await resolveDefaultBranch(metadata))}`;
  await mergeRef(metadata, target, target.replace('upstream/', ''), options);
  if (!options.check) await cleanupRepositoryOnlyPaths();
}

try {
  await main();
} finally {
  // 临时 index 目录由 mkdtemp 创建，正常退出时顺手清掉（失败也不影响结果）。
  await rm(join(tmpdir(), 'qin-upgrade-index-'), {
    force: true,
    recursive: true,
  });
}
