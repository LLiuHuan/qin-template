import type { IndexHtmlTransformResult, Plugin } from 'vite';

interface InjectAppLoadingPluginOptions {
  preferenceStorageKey: string;
}

const APP_CONTAINER_PATTERN = /<div\s+id=["']app["']\s*>\s*<\/div>/iu;

/**
 * 在应用脚本执行前恢复明暗模式并展示轻量加载态。
 *
 * 加载节点位于 #app 内，Vue 挂载时会自动替换，无需运行时额外清理。读取缓存
 * 全程容错，隐私模式、损坏 JSON 或旧版偏好都不会阻断页面启动。
 */
function injectAppLoadingPlugin({
  preferenceStorageKey,
}: InjectAppLoadingPluginOptions): Plugin {
  const serializedStorageKey = JSON.stringify(preferenceStorageKey);
  const themeScript = `try{var value=localStorage.getItem(${serializedStorageKey});var state=value?JSON.parse(value):null;var mode=state&&state.preferences&&state.preferences.theme&&state.preferences.theme.mode;var dark=mode==='dark'||(mode!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);document.documentElement.style.colorScheme=dark?'dark':'light'}catch(e){}`;
  const loadingMarkup = [
    '<div id="app">',
    '<div id="app-loading" role="status" aria-live="polite" aria-label="Loading">',
    '<span class="app-loading-spinner" aria-hidden="true"></span>',
    '</div>',
    '<noscript><div class="app-noscript">This application requires JavaScript.</div></noscript>',
    '</div>',
  ].join('');

  return {
    enforce: 'pre',
    name: 'qin:inject-app-loading',
    transformIndexHtml(html): IndexHtmlTransformResult {
      if (!APP_CONTAINER_PATTERN.test(html)) {
        throw new Error(
          'Unable to inject app loading: #app container not found',
        );
      }
      return {
        html: html.replace(APP_CONTAINER_PATTERN, loadingMarkup),
        tags: [
          {
            children: themeScript,
            injectTo: 'head-prepend',
            tag: 'script',
          },
          {
            children:
              '#app-loading{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#fff;color:#006be6}.dark #app-loading{background:#070707;color:#409eff}.app-loading-spinner{width:32px;height:32px;border:3px solid currentColor;border-right-color:transparent;border-radius:9999px;animation:app-loading-spin .75s linear infinite}.app-noscript{padding:24px;font:14px system-ui,sans-serif}@keyframes app-loading-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.app-loading-spinner{animation-duration:1.5s}}',
            injectTo: 'head-prepend',
            tag: 'style',
          },
        ],
      };
    },
  };
}

export { injectAppLoadingPlugin };
export type { InjectAppLoadingPluginOptions };
