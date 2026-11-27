import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    workspace: 'Workspace',
  },
  dashboard: {
    welcome: 'Welcome back, {name}',
    intro:
      'This is the built-in static workspace sample: all numbers and activities are demo data. Connect your backend and replace them with real requests.',
    staticBadge: 'Static sample',
    kpi: {
      orders: 'Orders today',
      ordersHint: 'Up 12.5% vs yesterday',
      revenue: 'Revenue this month',
      revenueHint: 'Up 8.2% vs last month',
      users: 'Active users',
      usersHint: 'Unique sign-ins in the last 7 days',
      conversion: 'Conversion rate',
      conversionHint: 'Buyers / visitors',
    },
    quickStart: {
      title: 'Quick start',
      description:
        'Walk through the steps below to get familiar with this admin template, then turn it into your own product.',
      stepApiTitle: '1. Connect your API',
      stepApiDescription:
        'Add request modules under src/api and point VITE_API_PROXY_URL in .env at your backend during development.',
      stepThemeTitle: '2. Adjust the theme',
      stepThemeDescription:
        'Design tokens are injected from src/theme; pages should never override component internals.',
      stepComponentTitle: '3. Copy component usage',
      stepComponentDescription:
        'The Components page collects the common patterns of the current UI library, ready to copy into business pages.',
    },
    activity: {
      title: 'Recent activity',
      description:
        'Static sample data. Replace it with your audit log or message API.',
      tagLogin: 'Login',
      tagUser: 'User',
      tagSetting: 'Settings',
      tagDeploy: 'Release',
      item1Title: 'Administrator signed in',
      item1Description: 'From 127.0.0.1 · Chrome',
      item2Title: 'User "Alice" created',
      item2Description: 'Created by Admin in user management',
      item3Title: 'Site settings updated',
      item3Description: 'Site name, logo and ICP number were saved',
      item4Title: 'Frontend release finished',
      item4Description: 'Version v1.0.2 · build took 42s',
    },
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
