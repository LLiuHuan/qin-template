import type { Plugin } from 'vite';

import { createHash } from 'node:crypto';

import { loadEnv } from 'vite';

const GLOBAL_CONFIG_FILE_NAME = '_app.config.js';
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
      const hash = createHash('sha256')
        .update(source)
        .digest('hex')
        .slice(0, 8);
      assetFileName = `${GLOBAL_CONFIG_FILE_NAME}?v=${version}-${hash}`;
    },
    generateBundle() {
      this.emitFile({
        fileName: GLOBAL_CONFIG_FILE_NAME,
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

function ensureTrailingSlash(path: string): string {
  return path.endsWith('/') ? path : `${path}/`;
}

export { extraAppConfigPlugin };
export type { ExtraAppConfigOptions };
