import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    accountProfile: 'Profile',
  },
  account: {
    account: 'Sign-in account',
    nickname: 'Nickname',
    nicknamePlaceholder: 'Please enter a nickname',
    email: 'Email',
    emailPlaceholder: 'Please enter an email address',
    description: 'Bio',
    descriptionPlaceholder: 'Please enter a short bio',
    roles: 'Roles',
    rolesEmpty: 'No roles',
    loginAt: 'Sign-in time',
    loginAtHint: 'Demo value: the moment this page was opened.',
    profile: 'Basic profile',
    profileHint:
      'The form only updates local state on this page and never submits to the server.',
    saveProfile: 'Save profile',
    password: 'Change password',
    passwordHint:
      'The demo does not validate passwords; the button only clears the inputs and shows a notice.',
    oldPassword: 'Current password',
    oldPasswordPlaceholder: 'Please enter the current password',
    newPassword: 'New password',
    newPasswordPlaceholder: 'Please enter a new password',
    confirmPassword: 'Confirm new password',
    confirmPasswordPlaceholder: 'Please repeat the new password',
    savePassword: 'Change password',
    demoNotice: 'The demo environment does not call any API',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
