import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    messageLog: '消息记录',
  },
  systemMessageLog: {
    attempts: '尝试次数',
    content: '邮件正文（脱敏）',
    createdAt: '发送时间',
    deleteConfirm: '删除后该条发送记录不再可查，且不可恢复。',
    deleteTitle: '确认删除发给「{recipient}」的记录？',
    deleted: '发送记录已删除',
    detail: '记录详情',
    email: '收件邮箱',
    emailLog: '邮件记录',
    empty: '没有匹配的发送记录',
    event: '发送事件',
    ip: '请求 IP',
    mobile: '手机号',
    reset: '重置',
    search: '查询',
    smsContentHint:
      '短信详情不返回短信正文与验证码，只提供脱敏摘要，避免记录页成为验证码旁路。',
    smsLog: '短信记录',
    status: '验证状态',
    statusAll: '全部状态',
    statusUnverified: '未验证',
    statusVerified: '已验证',
    summary: '共 {total} 条记录',
  },
} satisfies LocaleMessages;
