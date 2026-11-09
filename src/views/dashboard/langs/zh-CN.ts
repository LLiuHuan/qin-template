import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    workspace: '工作台',
  },
  dashboard: {
    welcome: '欢迎回来，{name}',
    stats: {
      title: '运营概览',
      window: '统计窗口',
      days: '近 {days} 天',
      refresh: '刷新统计',
      loading: '正在加载统计…',
      empty: '暂无统计数据',
      users: '用户总数',
      usersHint: '启用 {enabled} · 停用 {disabled}',
      newUsers: '窗口内新增用户',
      newUsersHint: '上一窗口 {previous} · 环比 {rate}',
      signIns: '登录成功',
      signInsHint: '失败 {failed} · 去重用户 {unique}',
      operations: '操作审计',
      operationsHint: '上一窗口 {previous}',
      notices: '已发布通知',
      noticesHint: '共 {total} 条 · 已读率 {rate}',
      online: '在线会话',
      onlineHint: '在线用户 {users}',
    },
    trends: {
      title: '近况趋势',
      window: '近 {days} 天',
      operations: '操作次数',
      signIns: '登录成功',
      newUsers: '新增用户',
      max: '峰值 {max}',
      empty: '窗口内没有可展示的趋势数据',
    },
    system: {
      title: '平台规模',
      roles: '角色',
      permissions: '权限',
      menus: '菜单',
      departments: '部门',
      lastSignIn: '最近一次登录成功',
    },
    modules: {
      title: '操作最多的模块',
      empty: '窗口内还没有操作记录',
    },
  },
} satisfies LocaleMessages;
