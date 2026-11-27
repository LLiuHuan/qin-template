import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    workspace: '工作台',
  },
  dashboard: {
    welcome: '欢迎回来，{name}',
    subtitle:
      '这是生成模板自带的静态工作台：指标、入口和动态都是演示数据，页面不请求后端接口。',
    badge: '静态演示数据',
    stats: {
      title: '今日概况',
      todayVisits: '今日访问',
      todayVisitsHint: '较昨日 +12.4%',
      todayVisitsUnit: '次',
      newUsers: '新增用户',
      newUsersHint: '本周累计 642 人',
      newUsersUnit: '人',
      todos: '待办事项',
      todosHint: '其中 3 项今天到期',
      todosUnit: '项',
      messages: '系统消息',
      messagesHint: '5 条尚未阅读',
      messagesUnit: '条',
    },
    quickStart: {
      title: '快速开始',
      description: '生成产物里保留下来的页面，都可以从这里直接进入。',
      demo: '组件演示',
      demoHint: '按类型展示 element-plus 控件',
      profile: '个人中心',
      profileHint: '查看当前会话里的账号资料',
      forbidden: '403 页面',
      forbiddenHint: '无权限状态的异常页示例',
      serverError: '500 页面',
      serverErrorHint: '服务异常的异常页示例',
    },
    activity: {
      title: '最近动态',
      description: '固定展示 4 条示例记录，真实项目里换成自己的接口数据。',
      config: '管理员更新了系统配置',
      user: '新增用户「李雷」已通过审批',
      role: '「运营」角色的菜单权限被调整',
      backup: '每日数据备份已完成',
      system: '系统',
      account: '账号',
      permission: '权限',
      maintenance: '运维',
    },
  },
} satisfies LocaleMessages;
