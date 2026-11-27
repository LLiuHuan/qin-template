#!/usr/bin/env node
/**
 * 发 npm 包前的准备（`prepack`）。
 *
 * npm 打包会**剔除所有 lockfile**，而生成器依赖模板的 `pnpm-lock.yaml` 来把产物的依赖
 * 钉在与模板一致的版本上。没有 lock，产物第一次 `pnpm install` 就会把 `^` 依赖解析到最新，
 * 工具链随之漂移（踩过：产物里 oxlint 1.68 变成 1.95，新版规则把模板判红）。
 *
 * 所以这里把根目录的 lock 复制一份到 `scripts/create/`（该目录会进包、但不会复制进生成的项目）。
 * 单一真相源仍然是根目录的 `pnpm-lock.yaml`。
 */
import { copyFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(REPO_ROOT, 'pnpm-lock.yaml');
const destination = join(REPO_ROOT, 'scripts/create/pnpm-lock.yaml');

await copyFile(source, destination);
console.log(`预置 lockfile 到包内：scripts/create/pnpm-lock.yaml`);
