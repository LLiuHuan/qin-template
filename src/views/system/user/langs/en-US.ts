import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    user: 'Users',
  },
  systemUser: {
    account: 'Account',
    accountHint: '1 to 64 characters without whitespace or control characters',
    address: 'Address',
    bindingsHint:
      'Without any role or department selected the user can still sign in, but gains no role or department affiliation.',
    menusHint:
      'Menu visibility is independent of API permissions and is not granted automatically by a role: which menus this account can see depends on grants made to the account itself, its roles or its departments. If a new account signs in without any business menu, grant them from "Menu management -> Menu visibility" or the role page action.',
    confirmPassword: 'Confirm password',
    create: 'New user',
    created: 'User "{name}" was created',
    createdAt: 'Created at',
    deleteConfirm:
      'Deletion cannot be undone; the account, its roles and its departments are all removed.',
    deleteTitle: 'Delete user "{name}"?',
    dept: 'Department',
    depts: 'Departments',
    edit: 'Edit user',
    email: 'Email',
    empty: 'No matching users',
    filterAccount: 'Account',
    filterDept: 'Department',
    filterMobile: 'Mobile',
    filterNickName: 'Nickname',
    filterRole: 'Role',
    gender: 'Gender',
    genderFemale: 'Female',
    genderMale: 'Male',
    genderUnknown: 'Undisclosed',
    mobile: 'Mobile',
    nickName: 'Nickname',
    password: 'Password',
    passwordHint: '6 to 72 bytes long',
    passwordResetHint:
      'An existing password can only be changed with the reset-password action in the list.',
    remark: 'Remark',
    reset: 'Reset',
    resetPassword: 'Reset password',
    resetPasswordDone: 'Password for "{name}" was reset',
    resetPasswordHint: '6 to 72 bytes long.',
    resetPasswordMismatch: 'The two passwords do not match',
    resetPasswordTitle: 'Reset the password of "{name}"',
    role: 'Role',
    roles: 'Roles',
    search: 'Search',
    status: 'Status',
    statusAll: 'All statuses',
    statusDisabled: 'Disabled',
    statusEditHint:
      'Change the status of an existing user with the switch in the list.',
    statusEnabled: 'Enabled',
    submit: 'Save',
    summary: '{total} users',
    updated: 'User "{name}" was saved',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
