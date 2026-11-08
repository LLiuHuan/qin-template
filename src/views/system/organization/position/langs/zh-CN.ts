import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    organizationPosition: '岗位管理',
  },
  systemPost: {
    code: '岗位编码',
    codeHint:
      '以字母或数字开头，可含字母、数字、点、下划线、冒号、连字符，例如 ops_engineer',
    create: '新增岗位',
    created: '岗位「{name}」已创建',
    deleteConfirm: '删除后不可恢复；仍被用户引用的岗位会被服务端拒绝。',
    deleteTitle: '确认删除岗位「{name}」？',
    edit: '编辑岗位',
    empty: '没有匹配的岗位',
    filterCode: '岗位编码',
    filterName: '岗位名称',
    name: '岗位名称',
    remark: '备注',
    reset: '重置',
    search: '查询',
    sort: '排序',
    status: '状态',
    statusAll: '全部状态',
    statusDisabled: '禁用',
    statusEnabled: '启用',
    submit: '保存',
    summary: '共 {total} 个岗位',
    updated: '岗位「{name}」已保存',
  },
} satisfies LocaleMessages;
