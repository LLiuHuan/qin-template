import type { LocaleMessages } from '@/locales/typing';

export default {
  route: { serverError: '服务异常' },
  exception: {
    backToLogin: '返回登录',
    retry: '重新加载',
    serverErrorDescription: '暂时无法加载用户或菜单数据，请稍后重试。',
    serverErrorInternalDescription:
      '应用初始化失败，尚未收到服务端响应。请先刷新页面重试。',
    serverErrorInternalHint:
      '这类失败通常来自前端本身（例如路由或配置冲突），与后端是否运行无关；如果刷新后仍然出现，请把浏览器控制台的错误信息反馈给管理员。',
    serverErrorNetworkDescription:
      '无法连接到服务端，请确认后端服务已启动后重试。',
    serverErrorNetworkHint:
      '这不一定是浏览器缓存问题：后端未启动、端口被占用或开发代理未就绪都会走到这里。',
    serverErrorTitle: '服务暂时不可用',
  },
} satisfies LocaleMessages;
