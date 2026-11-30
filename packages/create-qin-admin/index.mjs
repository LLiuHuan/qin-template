#!/usr/bin/env node
/**
 * `npm create qin-admin@latest <dir> -- --ui naive`
 *
 * 这个包只做一件事：找到模板包，把参数转交给它自带的生成器
 * （`qin-admin-template/scripts/create/index.mjs`），并告诉生成器“模板目录在这”。
 *
 * 生成逻辑全部在模板包里，这里不复制一份——否则两边一定会漂。
 *
 * ## 为什么要额外查一次最新模板版本
 *
 * `npm create` 走 npx 缓存：CLI 包版本不变时，它依赖的 `qin-admin-template` 会一直被复用，
 * 哪怕模板已经发了新版。踩过一次——模板 1.0.1 修了依赖漂移，用户却仍用缓存里的 1.0.0 生成，
 * 产物里 oxlint 被顶到最新、`pnpm check` 报错。
 *
 * 所以这里启动前问一次 registry 的 latest：装的是旧版就把该版本 tarball 下到临时目录直接用
 * （模板包无运行时依赖，解包即可，不需要 install）。离线或不需要时设
 * `QIN_SKIP_TEMPLATE_UPDATE=1` 跳过。
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';

const require = createRequire(import.meta.url);
const PACKAGE_NAME = 'qin-admin-template';
const REGISTRY = 'https://registry.npmjs.org';
/** 模板包里生成器的相对路径：本地副本与 registry 下载的 tarball 都要校验它存在。 */
const GENERATOR_ENTRY = 'scripts/create/index.mjs';

function resolveInstalledTemplateDir() {
  try {
    return dirname(require.resolve(`${PACKAGE_NAME}/package.json`));
  } catch {
    return '';
  }
}

function readPackageVersion(directory) {
  try {
    const manifest = JSON.parse(
      readFileSync(join(directory, 'package.json'), 'utf8'),
    );
    return typeof manifest.version === 'string' ? manifest.version : '';
  } catch {
    return '';
  }
}

function hasGenerator(directory) {
  return existsSync(join(directory, GENERATOR_ENTRY));
}

/**
 * 直接问 registry，不经过 npm CLI：`npm view` 会读写 `~/.npm` 缓存，而 npx 缓存正是这次的坑源，
 * 读个版本号也没必要付一次 CLI 启动开销。
 */
async function fetchPublishedTemplate() {
  if (process.env.QIN_SKIP_TEMPLATE_UPDATE === '1') return undefined;
  try {
    const response = await fetch(`${REGISTRY}/${PACKAGE_NAME}/latest`, {
      headers: { accept: 'application/vnd.npm.install-v1+json' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return undefined;
    const manifest = await response.json();
    const version =
      typeof manifest.version === 'string' ? manifest.version : '';
    const tarball = manifest.dist?.tarball ?? '';
    return version && tarball ? { tarball, version } : undefined;
  } catch {
    return undefined;
  }
}

/** 下载并解包模板包到临时目录，返回模板根目录（用完整体删除）。 */
async function downloadTemplate(tarballUrl) {
  const staging = mkdtempSync(join(tmpdir(), 'qin-create-template-'));
  try {
    const response = await fetch(tarballUrl, {
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) throw new Error(`下载失败（HTTP ${response.status}）`);
    const archive = join(staging, 'template.tgz');
    await writeFile(archive, Buffer.from(await response.arrayBuffer()));
    execFileSync('tar', ['-xzf', archive, '-C', staging], { stdio: 'ignore' });
    return { cleanup: staging, directory: join(staging, 'package') };
  } catch (error) {
    rmSync(staging, { force: true, recursive: true });
    throw error;
  }
}

let templateDir = resolveInstalledTemplateDir();
if (!templateDir || !hasGenerator(templateDir)) {
  console.error(
    `找不到 ${PACKAGE_NAME}（或版本过旧，缺少生成器）。\n` +
      '先安装：npm i -D qin-admin-template  或  pnpm add -D qin-admin-template',
  );
  process.exit(1);
}

const installedVersion = readPackageVersion(templateDir);
const published = await fetchPublishedTemplate();
let cleanupDirectory = '';

if (published && published.version !== installedVersion) {
  try {
    const downloaded = await downloadTemplate(published.tarball);
    // 下载来的 tarball 同样要校验：模板包重构挪走生成器后，老 CLI 不能拿着路径直接 spawn。
    if (!hasGenerator(downloaded.directory)) {
      rmSync(downloaded.cleanup, { force: true, recursive: true });
      throw new Error(`模板包里没有 ${GENERATOR_ENTRY}`);
    }
    templateDir = downloaded.directory;
    cleanupDirectory = downloaded.cleanup;
    console.log(
      `模板包 ${installedVersion || '(未知)'} → ${published.version}（已拉取最新版，npx 缓存里的旧依赖不再影响生成）`,
    );
  } catch (error) {
    console.warn(
      `拉取 ${PACKAGE_NAME}@${published.version} 失败，回退本地 ${installedVersion}：${error.message}`,
    );
  }
}

console.log(`使用模板包 ${readPackageVersion(templateDir) || '(未知)'}`);

// `npm create qin-admin@latest my-app -- --ui naive`：npm 会把 `--` 之后的参数传给我们，
// 但不同包管理器偶尔把分隔符也带进来，这里统一剔掉。
const forwarded = process.argv.slice(2).filter((argument) => argument !== '--');
const child = spawn(
  process.execPath,
  [
    join(templateDir, 'scripts/create/index.mjs'),
    ...forwarded,
    '--template-dir',
    templateDir,
  ],
  { stdio: 'inherit' },
);

child.on('error', (error) => {
  console.error(`启动生成器失败：${error.message}`);
  process.exitCode = 1;
});

child.on('close', (code) => {
  if (cleanupDirectory) {
    rmSync(cleanupDirectory, { force: true, recursive: true });
  }
  process.exitCode = code ?? 1;
});
