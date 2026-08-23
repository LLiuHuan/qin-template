import type { LocaleMessages } from '@/locales/typing';

export default {
  route: { serverError: '服务异常' },
  exception: {
    retry: '重新加载',
    serverErrorDescription: '暂时无法加载用户或菜单数据，请稍后重试。',
    serverErrorTitle: '服务暂时不可用',
  },
} satisfies LocaleMessages;
