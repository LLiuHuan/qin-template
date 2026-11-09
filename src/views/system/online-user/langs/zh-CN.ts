import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    onlineUser: '在线用户',
  },
  systemOnlineUser: {
    app: '登录应用',
    client: '客户端',
    deptId: '部门 ID',
    deviceDesktop: '桌面端',
    deviceMobile: '移动端',
    deviceOther: '其他设备',
    empty: '没有在线用户',
    expireAt: '会话过期时间',
    hint: '会话键只用于强制下线，列表仅展示前 8 位；悬停可查看完整值。',
    ip: '登录 IP',
    kick: '强制下线',
    kickConfirm: '该会话会立即失效，用户需要重新登录后才能继续访问。',
    kickTitle: '确认强制下线「{name}」？',
    kicked: '会话已强制下线',
    loginAt: '登录时间',
    refreshCount: '刷新次数',
    reset: '重置',
    search: '查询',
    summary: '共 {total} 个在线会话',
    tokenKey: '会话键',
    user: '用户',
    userId: '用户 ID',
    username: '用户名',
  },
} satisfies LocaleMessages;
