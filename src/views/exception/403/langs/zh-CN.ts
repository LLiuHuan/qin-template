import type { LocaleMessages } from '@/locales/typing';

export default {
  route: { forbidden: '无权访问' },
  exception: {
    backLogin: '返回登录',
    forbiddenDescription: '当前账号没有访问该页面的权限。',
    forbiddenTitle: '无权访问',
  },
} satisfies LocaleMessages;
