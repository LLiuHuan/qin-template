import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    workspace: '工作台',
  },
  dashboard: {
    welcome: '欢迎回来，{name}',
    subtitle: '静态工作台示例，页面数据均为本地演示内容。',
    environment: '演示环境',
    kpi: {
      visits: '今日访问',
      visitsHint: '较昨日 +12.4%',
      newUsers: '新增用户',
      newUsersHint: '较昨日 +3.1%',
      todos: '待办事项',
      todosHint: '其中 2 项已逾期',
      messages: '系统消息',
      messagesHint: '5 条未读',
    },
    quickStart: {
      title: '快速开始',
      description:
        '组件演示页覆盖了常用 tdesign-vue-next 组件，个人中心可查看当前登录用户信息。',
      demo: '浏览组件演示',
      profile: '完善个人资料',
    },
    activity: {
      title: '最近动态',
      tags: {
        success: '成功',
        info: '新增',
        warning: '待处理',
      },
      items: {
        config: '管理员更新了系统配置',
        configTime: '10 分钟前',
        register: '新用户「张伟」完成注册',
        registerTime: '32 分钟前',
        backup: '定时任务「数据备份」执行完成',
        backupTime: '2 小时前',
        alerts: '检测到 3 条待处理的登录告警',
        alertsTime: '昨天 18:20',
      },
    },
  },
} satisfies LocaleMessages;
