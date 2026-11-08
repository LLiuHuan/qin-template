import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    permission: '权限池',
  },
  systemPermission: {
    code: '权限码',
    description: '说明',
    empty: '没有匹配的权限码',
    readOnlyNotice:
      '权限池由数据库迁移与后端路由元数据维护，管理端只读；权限组从这里挑选权限码。',
    refresh: '刷新',
    reset: '重置',
    search: '搜索权限码或说明',
    status: '状态',
    statusDisabled: '停用',
    statusEnabled: '启用',
    summary: '共 {total} 个权限码，其中启用 {enabled} 个',
  },
} satisfies LocaleMessages;
