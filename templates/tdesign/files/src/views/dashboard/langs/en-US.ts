import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    workspace: 'Workspace',
  },
  dashboard: {
    welcome: 'Welcome back, {name}',
    subtitle:
      'A static workbench example, all data on this page is local demo content.',
    environment: 'Demo environment',
    kpi: {
      visits: 'Visits today',
      visitsHint: '+12.4% vs. yesterday',
      newUsers: 'New users',
      newUsersHint: '+3.1% vs. yesterday',
      todos: 'Todo items',
      todosHint: '2 of them are overdue',
      messages: 'System messages',
      messagesHint: '5 unread',
    },
    quickStart: {
      title: 'Quick start',
      description:
        'The component demo page covers common tdesign-vue-next components, and the profile page shows the current user.',
      demo: 'Browse components',
      profile: 'Edit profile',
    },
    activity: {
      title: 'Recent activity',
      tags: {
        success: 'Success',
        info: 'New',
        warning: 'Pending',
      },
      items: {
        config: 'An administrator updated the system settings',
        configTime: '10 minutes ago',
        register: 'New user "Zhang Wei" signed up',
        registerTime: '32 minutes ago',
        backup: 'Scheduled job "Data backup" finished',
        backupTime: '2 hours ago',
        alerts: '3 sign-in alerts are waiting for review',
        alertsTime: 'Yesterday 18:20',
      },
    },
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
