import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    accountProfile: 'Profile',
  },
  account: {
    account: 'Account',
    avatar: 'Avatar URL',
    homePath: 'Signs in to {path}',
    issueLength: 'The new password must be 6 to 72 bytes long',
    issueMismatch: 'The two new passwords do not match',
    issueOld: 'Enter your current password',
    issueSame: 'The new password must differ from the current one',
    newPassword: 'New password',
    oldPassword: 'Current password',
    password: 'Change password',
    passwordHint:
      'Changing the password only affects the signed-in account and the server verifies the current password. The new password must be 6 to 72 bytes long and differ from the current one.',
    passwordSaved: 'Password was changed',
    profile: 'Profile',
    profileHint:
      'Only the display profile of the signed-in account can be edited here. The account itself, its roles and its departments are maintained by administrators.',
    profileSaved: 'Profile was saved',
    savePassword: 'Change password',
    saveProfile: 'Save profile',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
