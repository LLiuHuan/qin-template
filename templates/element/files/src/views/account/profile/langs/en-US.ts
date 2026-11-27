import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    accountProfile: 'Account profile',
  },
  account: {
    account: 'Login account',
    avatar: 'Avatar URL',
    confirmPassword: 'Confirm new password',
    demoHint: 'The demo environment never writes the form back to the backend.',
    demoSaved: 'No API is wired up in the demo environment',
    description: 'Bio',
    email: 'Email',
    homePath: 'Default home page',
    issueLength: 'The new password must be between 6 and 72 bytes long',
    issueMismatch: 'The two new passwords do not match',
    issueOld: 'Enter your current password',
    issueSame: 'The new password must differ from the current one',
    name: 'Display name',
    newPassword: 'New password',
    noRole: 'No role assigned',
    oldPassword: 'Current password',
    password: 'Change password',
    passwordHint:
      'Changing the password only affects the current account and the backend verifies the current one; the new password must be 6 to 72 bytes long and differ from the current password.',
    profile: 'Basic profile',
    profileHint:
      'Only the display profile of the current account can be edited here. The account itself, its roles and departments are maintained by administrators.',
    savePassword: 'Change password',
    saveProfile: 'Save profile',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
