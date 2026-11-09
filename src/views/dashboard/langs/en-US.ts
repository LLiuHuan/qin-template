import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    workspace: 'Workspace',
  },
  dashboard: {
    welcome: 'Welcome back, {name}',
    stats: {
      title: 'Operations overview',
      window: 'Window',
      days: 'Last {days} days',
      refresh: 'Refresh metrics',
      loading: 'Loading metrics…',
      empty: 'No metrics available yet',
      users: 'Total users',
      usersHint: 'Enabled {enabled} · disabled {disabled}',
      newUsers: 'New users in window',
      newUsersHint: 'Previous {previous} · change {rate}',
      signIns: 'Successful sign-ins',
      signInsHint: 'Failed {failed} · unique {unique}',
      operations: 'Audited operations',
      operationsHint: 'Previous {previous}',
      notices: 'Published notices',
      noticesHint: '{total} total · read rate {rate}',
      online: 'Online sessions',
      onlineHint: '{users} online users',
    },
    trends: {
      title: 'Recent activity',
      window: 'Last {days} days',
      operations: 'Operations',
      signIns: 'Sign-ins',
      newUsers: 'New users',
      max: 'Peak {max}',
      empty: 'No trend data in this window',
    },
    system: {
      title: 'Platform scale',
      roles: 'Roles',
      permissions: 'Permissions',
      menus: 'Menus',
      departments: 'Departments',
      lastSignIn: 'Last successful sign-in',
    },
    modules: {
      title: 'Busiest modules',
      empty: 'No audited operations in this window',
    },
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
