import type { Plugin } from 'vite';

const APP_VERSION_FILE_NAME = '_app.version.json';

interface AppMetadataPluginOptions {
  buildId: string;
  version: string;
}

/**
 * 输出可被运行中应用轮询的部署版本文件。
 *
 * 相比读取入口页的 ETag，这个文件不依赖静态服务器是否保留响应头，也不会把
 * CDN 对 index.html 的压缩或缓存差异误判为一次新部署。
 */
function appMetadataPlugin({
  buildId,
  version,
}: AppMetadataPluginOptions): Plugin {
  return {
    apply: 'build',
    generateBundle() {
      this.emitFile({
        fileName: APP_VERSION_FILE_NAME,
        source: `${JSON.stringify({ buildId, version })}\n`,
        type: 'asset',
      });
    },
    name: 'qin:app-metadata',
  };
}

export { APP_VERSION_FILE_NAME, appMetadataPlugin };
export type { AppMetadataPluginOptions };
