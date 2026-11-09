import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    onlineUser: 'Online users',
  },
  systemOnlineUser: {
    app: 'Login app',
    client: 'Client',
    deptId: 'Dept ID',
    deviceDesktop: 'Desktop',
    deviceMobile: 'Mobile',
    deviceOther: 'Other device',
    empty: 'No online users',
    expireAt: 'Session expires at',
    hint: 'The session key is used for force-offline only; the list shows its first 8 characters and reveals the full value on hover.',
    ip: 'Login IP',
    kick: 'Force offline',
    kickConfirm:
      'The session is revoked immediately and the user must sign in again to continue.',
    kickTitle: 'Force offline "{name}"?',
    kicked: 'Session forced offline',
    loginAt: 'Login at',
    refreshCount: 'Refresh count',
    reset: 'Reset',
    search: 'Search',
    summary: '{total} online sessions',
    tokenKey: 'Session key',
    user: 'User',
    userId: 'User ID',
    username: 'Username',
  },
} satisfies LocaleMessages;
