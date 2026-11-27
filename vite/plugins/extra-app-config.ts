import type { Plugin } from 'vite';

import { createHash } from 'node:crypto';

import { loadEnv } from 'vite';

const GLOBAL_CONFIG_FILE_NAME = '_app.config';
const GLOBAL_CONFIG_NAME = '_QIN_ADMIN_APP_CONF_';

interface ExtraAppConfigOptions {
  mode: string;
  root: string;
  version: string;
}

/**
 * 将 VITE_GLOB_* 配置抽离为可在部署后替换的静态脚本。
 *
 * 只暴露 VITE_GLOB_ 前缀变量，避免把其它环境变量意外打包进浏览器。
 *
 * 文件名带上版本与内容 hash（`_app.config-<version>-<hash>.js`），而不是给固定
 * 名字加 `?v=` 查询串：部分 CDN 在缓存键里忽略 query-string，旧配置会一直被
 * 命中，改完配置刷新页面也看不到变化。hash 进文件名后每次构建的 URL 都不同，
 * 天然绕开缓存；部署后仍要覆盖配置时，覆盖入口页引用到的那个具体文件名即可。
 */
function extraAppConfigPlugin({
  mode,
  root,
  version,
}: ExtraAppConfigOptions): Plugin {
  let source = '';
  let publicPath = '/';
  let assetFileName = GLOBAL_CONFIG_FILE_NAME;

  return {
    apply: 'build',
    configResolved(config) {
      publicPath = ensureTrailingSlash(config.base);
      const configValues = loadEnv(mode, root, 'VITE_GLOB_');
      source = createConfigSource(configValues);
      assetFileName = createRuntimeConfigFileName(version, source);
    },
    generateBundle() {
      this.emitFile({
        fileName: assetFileName,
        source,
        type: 'asset',
      });
    },
    name: 'qin:extra-app-config',
    transformIndexHtml(html) {
      return {
        html,
        tags: [
          {
            attrs: { src: `${publicPath}${assetFileName}` },
            injectTo: 'head-prepend',
            tag: 'script',
          },
        ],
      };
    },
  };
}

function createConfigSource(config: Record<string, string>): string {
  const serialized = JSON.stringify(config).replace(/</gu, '\\u003c');
  return [
    `window.${GLOBAL_CONFIG_NAME}=${serialized};`,
    `Object.freeze(window.${GLOBAL_CONFIG_NAME});`,
    `Object.defineProperty(window,"${GLOBAL_CONFIG_NAME}",{configurable:false,writable:false});`,
  ].join('');
}

/** 生成带版本与内容 hash 的运行时配置文件名。 */
function createRuntimeConfigFileName(version: string, source: string): string {
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 8);
  return `${GLOBAL_CONFIG_FILE_NAME}-${version}-${hash}.js`;
}

function ensureTrailingSlash(path: string): string {
  return path.endsWith('/') ? path : `${path}/`;
}

export { createRuntimeConfigFileName, extraAppConfigPlugin };
export type { ExtraAppConfigOptions };
