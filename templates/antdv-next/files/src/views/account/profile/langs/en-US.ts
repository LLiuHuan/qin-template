import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    accountProfile: 'Profile',
  },
  account: {
    account: 'Sign-in account',
    accountInfo: 'Account information',
    accountInfoHint:
      'Account information comes from the current session; the demo environment never submits changes.',
    bio: 'Bio',
    confirmPassword: 'Confirm new password',
    demoNotice: 'This demo environment has no backend connected',
    email: 'Email',
    homePath: 'Signs in to {path}',
    newPassword: 'New password',
    nickName: 'Nickname',
    noRoles: 'No roles',
    oldPassword: 'Current password',
    password: 'Change password',
    passwordHint:
      'The demo page only validates on the client: both new passwords must match and be 6 to 72 characters long; nothing is persisted.',
    profile: 'Basic profile',
    profileHint:
      'Only display fields can be edited here. A real project validates and saves them on the server; this page just demonstrates antdv-next Form.',
    roles: 'Roles',
    ruleConfirmPassword: 'Enter the new password again',
    ruleEmail: 'The email format is invalid',
    ruleNewPassword: 'Enter a new password',
    ruleNickName: 'Enter a nickname',
    ruleNickNameLength: 'The nickname must be at most 32 characters',
    ruleOldPassword: 'Enter the current password',
    rulePasswordLength: 'The new password must be 6 to 72 characters long',
    rulePasswordMismatch: 'The two new passwords do not match',
    savePassword: 'Change password',
    saveProfile: 'Save profile',
    userId: 'User ID',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
