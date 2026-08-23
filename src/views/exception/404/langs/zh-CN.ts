import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    notFound: '页面不存在',
  },
  exception: {
    backWorkspace: '返回工作台',
    notFoundDescription: '当前地址可能已失效，或者你没有可访问的对应页面。',
    notFoundTitle: '页面不存在',
  },
} satisfies LocaleMessages;
