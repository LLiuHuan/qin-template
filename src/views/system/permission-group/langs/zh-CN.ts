import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    permissionGroup: '权限组',
  },
  systemPermissionGroup: {
    bindings: '主体绑定',
    bindingsHint:
      '把权限组绑定到用户、角色或部门主体；过期时间为 Unix 秒，0 表示长期有效。空选表示解除全部绑定。',
    bindingsSaved: '主体绑定已保存',
    childGroup: '新增子组',
    code: '权限组编码',
    codeHint:
      '小写字母开头，可含小写字母、数字、点、下划线、冒号、连字符；创建后不可修改',
    create: '新增权限组',
    created: '权限组「{name}」已创建',
    deleteConfirm:
      '删除后不可恢复，且只允许删除没有子组、也没有主体绑定的权限组。',
    deleteTitle: '确认删除权限组「{name}」？',
    description: '描述',
    direct: '直接权限',
    edit: '编辑权限组',
    expireAtPlaceholder: '0 = 长期有效',
    effective: '有效权限',
    empty: '暂无权限组',
    groupName: '权限组名称',
    directAdd: '添加权限',
    directDuplicate: '存在重复的权限码，请删除重复行后再保存。',
    directEmpty: '该主体没有直接权限；不添加任何行并保存表示清空。',
    directExpireHint:
      '过期时间为 Unix 秒，0 表示长期有效；填写的时间必须晚于当前时间。',
    directExpired: '已过期',
    directPanel: '主体直接权限',
    directHint:
      '直接权限独立于权限组：DENY 在多主体组合中优先于任意 ALLOW。保存会完整替换该主体的直接权限，因此界面里的每一行都必须合法。',
    directLoad: '读取直接权限',
    directMissing: '未选择权限码',
    directSaved: '主体直接权限已保存',
    directUnavailable: '权限码不在启用中的权限池内',
    effectAllow: '允许',
    effectDeny: '拒绝',
    loadBindings: '加载绑定',
    parent: '父权限组',
    parentRoot: '顶级权限组',
    permissionCount: '{direct} 直接 / {effective} 有效',
    permissionExtra: '不在权限池中的权限码',
    permissionExtraHint:
      '这些权限码不在当前权限池内（例如超级管理员通配符），保存时会原样保留。',
    permissionHint:
      '勾选要直接授予该权限组的权限码；继承自父组的权限不可在此取消。',
    permissionSearch: '搜索权限码',
    permissions: '权限数量',
    priority: '优先级',
    save: '保存',
    selectedCount: '已选 {count} 项',
    status: '状态',
    statusDisabled: '禁用',
    statusEnabled: '启用',
    subjectDept: '部门',
    subjectId: '主体ID',
    subjectRole: '角色',
    subjectType: '主体类型',
    subjectUser: '用户',
    updated: '权限组「{name}」已保存',
  },
} satisfies LocaleMessages;
