import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueDevTools from 'vite-plugin-vue-devtools';
import tailwindcss from '@tailwindcss/vite';
import packageJson from './package.json' with { type: 'json' };
import { appMetadataPlugin } from './vite/plugins/app-metadata';
import { extraAppConfigPlugin } from './vite/plugins/extra-app-config';
import { injectAppLoadingPlugin } from './vite/plugins/inject-app-loading';

function readPort(value: string | undefined): number {
  const port = Number(value || 3006);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`VITE_PORT 必须是 1 到 65535 之间的整数，当前值：${value}`);
  }
  return port;
}

function readBaseUrl(value: string | undefined): string {
  const base = value?.trim() || '/';
  if (base !== './' && !base.startsWith('/') && !/^https?:\/\//u.test(base)) {
    throw new Error(
      'VITE_BASE_URL 必须是 ./、以 / 开头的路径或完整 HTTP(S) 地址',
    );
  }
  return base.endsWith('/') ? base : `${base}/`;
}

function readProxyTarget(value: string | undefined): string | undefined {
  const target = value?.trim();
  if (!target) return undefined;

  try {
    const url = new URL(target);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
  } catch {
    throw new Error('VITE_API_PROXY_URL 必须是完整的 HTTP(S) 地址');
  }
  return target;
}

export default ({
  command,
  mode,
}: {
  command: 'build' | 'serve';
  mode: string;
}) => {
  const root = process.cwd();
  const env = loadEnv(mode, root);
  const port = readPort(env.VITE_PORT);
  const base = readBaseUrl(env.VITE_BASE_URL);
  const proxyTarget = readProxyTarget(env.VITE_API_PROXY_URL);
  const version = env.VITE_VERSION?.trim() || packageJson.version;
  const buildId = env.VITE_BUILD_ID?.trim() || new Date().toISOString();
  const enableDevtools = command === 'serve' && env.VITE_DEVTOOLS === 'true';
  const storagePrefix = env.VITE_STORAGE_PREFIX?.trim() || 'qin-admin:';

  return defineConfig({
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
      __APP_VERSION__: JSON.stringify(version),
    },
    base,
    server: {
      port,
      watch: { ignored: ['**/output/**'] },
      // 端口被其他本地服务占用时自动尝试下一个可用端口，避免开发服务直接退出。
      strictPort: false,
      // 未配置代理目标时完全省略 proxy，避免请求阶段才抛出无效 target。
      ...(proxyTarget
        ? {
            proxy: {
              '/api': {
                target: proxyTarget,
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api/, ''),
              },
            },
          }
        : {}),
    },
    resolve: {
      tsconfigPaths: true,
    },
    plugins: [
      injectAppLoadingPlugin({
        preferenceStorageKey: `${storagePrefix}${version}-settingStore`,
      }),
      extraAppConfigPlugin({
        mode,
        root,
        version,
      }),
      appMetadataPlugin({ buildId, version }),
      vue(),
      tailwindcss(),
      enableDevtools ? vueDevTools() : undefined,
    ],
    preview: {
      port,
      // 预览服务与开发服务保持相同的端口避让策略。
      strictPort: false,
    },
  });
};
