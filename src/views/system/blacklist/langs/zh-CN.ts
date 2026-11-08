import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    blacklist: '黑名单',
  },
  systemBlacklist: {
    createdAt: '创建时间',
    create: '新增规则',
    deleted: '黑名单规则已删除',
    deleteConfirm: '删除后该规则立即不再拦截请求，且不可恢复。',
    deleteTitle: '确认删除规则「{ip}」？',
    edit: '编辑规则',
    empty: '没有匹配的黑名单规则',
    ip: 'IP 规则',
    remark: '备注',
    reset: '重置',
    ruleHint:
      '支持单个 IP、CIDR（如 10.0.0.0/8）、英文逗号分隔的列表和 `*`；写入前会校验规则，非法规则不会被保存。',
    saved: '黑名单规则已保存',
    search: '查询',
    status: '状态',
    statusAll: '全部状态',
    statusBanned: '封禁中',
    statusReleased: '已解封',
    statusUpdated: '黑名单状态已更新',
    summary: '共 {total} 条规则',
  },
} satisfies LocaleMessages;
