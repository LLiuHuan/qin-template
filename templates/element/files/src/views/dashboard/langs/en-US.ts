import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    workspace: 'Workspace',
  },
  dashboard: {
    welcome: 'Welcome back, {name}',
    subtitle:
      'A static workspace shipped with the template: every metric, entry and activity below is demo data, so this page never calls the backend.',
    badge: 'Static demo data',
    stats: {
      title: "Today's overview",
      todayVisits: 'Visits today',
      todayVisitsHint: 'Up 12.4% from yesterday',
      todayVisitsUnit: 'times',
      newUsers: 'New users',
      newUsersHint: '642 so far this week',
      newUsersUnit: 'users',
      todos: 'Open tasks',
      todosHint: '3 of them are due today',
      todosUnit: 'items',
      messages: 'System messages',
      messagesHint: '5 of them are unread',
      messagesUnit: 'items',
    },
    quickStart: {
      title: 'Quick start',
      description:
        'Every page kept in the generated project can be opened from here.',
      demo: 'Component demo',
      demoHint: 'Element Plus controls grouped by type',
      profile: 'Account profile',
      profileHint: 'Inspect the account of the current session',
      forbidden: '403 page',
      forbiddenHint: 'Exception page sample for missing permission',
      serverError: '500 page',
      serverErrorHint: 'Exception page sample for server errors',
    },
    activity: {
      title: 'Recent activity',
      description:
        'Four fixed sample records; replace them with your own API data in a real project.',
      config: 'An administrator updated the system settings',
      user: 'New user “Li Lei” passed the approval flow',
      role: 'Menu permissions of the “Operations” role changed',
      backup: 'The daily data backup finished',
      system: 'System',
      account: 'Account',
      permission: 'Permission',
      maintenance: 'Maintenance',
    },
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
