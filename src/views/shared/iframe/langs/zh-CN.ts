import type { LocaleMessages } from '@/locales/typing';

export default {
  route: { iframeExample: 'Iframe 示例' },
  iframe: {
    invalidSource: 'Iframe 地址无效或不受支持',
    loadError: '内嵌页面加载失败或超时',
    loading: '正在加载内嵌页面',
    openExternally: '在新窗口打开',
    reload: '重新加载',
    title: '内嵌页面',
  },
} satisfies LocaleMessages;
