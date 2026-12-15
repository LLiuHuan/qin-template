import type { LocaleMessages } from '@/locales/typing';

export default {
  route: { forbidden: '无权访问' },
  exception: {
    backHome: '返回首页',
    forbiddenAccessFailedHint: '权限信息加载失败，可尝试重新登录。',
    forbiddenDescription: '当前账号没有访问该页面的权限。',
    forbiddenPermissionHint:
      '如需访问该页面，请切换有权限的账号或联系管理员开通。',
    forbiddenTitle: '无权访问',
    logout: '退出登录',
  },
} satisfies LocaleMessages;
