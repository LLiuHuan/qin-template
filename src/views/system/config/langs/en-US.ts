import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    config: 'System configuration',
  },
  systemConfig: {
    arrayHint: 'Separate multiple values with commas',
    empty:
      'This group has no declared keys in the database yet. The backend only accepts declared keys, so nothing can be invented here.',
    groupBasic: 'Basic',
    groupGeo: 'Geo',
    groupHint:
      'Keys come from database declarations; this page cannot add or remove them, and only changed keys are submitted.',
    groupLogin: 'Login',
    groupSms: 'SMS',
    groupSmtp: 'Email',
    groupUpload: 'Upload',
    groupWechat: 'WeChat',
    noChanges: 'Nothing to save',
    reload: 'Reload',
    reset: 'Discard changes',
    save: 'Save configuration',
    saved: 'Saved {count} configuration entries',
    secret: 'Secret',
    secretHint:
      'Leave empty to keep the current value; only a newly typed value overwrites it.',
  },
} satisfies LocaleMessages;
