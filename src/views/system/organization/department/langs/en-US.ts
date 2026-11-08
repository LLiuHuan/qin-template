import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    organizationDepartment: 'Departments',
  },
  systemDept: {
    addChild: 'Add child department',
    code: 'Department code',
    codeHint:
      'Starts with a letter or digit and may contain letters, digits, dot, underscore, colon, or hyphen',
    create: 'New department',
    created: 'Department "{name}" was created',
    deleteConfirm:
      'Deletion cannot be undone; a department with children or user bindings is rejected by the server.',
    deleteTitle: 'Delete department "{name}"?',
    edit: 'Edit department',
    email: 'Email',
    empty: 'No matching departments',
    filterCode: 'Department code',
    filterLeader: 'Leader',
    filterName: 'Department name',
    leader: 'Leader',
    mobile: 'Contact',
    matched: 'Filter match',
    name: 'Department name',
    parent: 'Parent department',
    parentRoot: 'Top-level department',
    remark: 'Remark',
    reset: 'Reset',
    search: 'Search',
    sort: 'Order',
    status: 'Status',
    statusDisabled: 'Disabled',
    statusEnabled: 'Enabled',
    submit: 'Save',
    summary: '{total} departments',
    type: 'Department type',
    typeCompany: 'Company',
    typeMerchant: 'Merchant',
    typeTenant: 'Tenant',
    typeUser: 'User',
    updated: 'Department "{name}" was saved',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
