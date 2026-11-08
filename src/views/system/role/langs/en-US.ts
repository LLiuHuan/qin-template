import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    role: 'Roles',
  },
  systemRole: {
    addChild: 'Add child role',
    bindingsEdit: 'Bind permission groups',
    bindingsEmpty: 'No permission group can be bound',
    bindingsHint:
      'Bind permission groups to this role so its users inherit their permissions. Expiry is a Unix timestamp where 0 means permanent; clearing every box removes all bindings. Saving fully replaces the existing bindings of this role.',
    bindingsSave: 'Save bindings',
    bindingsSaved: 'Permission-group bindings of role "{name}" were saved',
    bindingsTitle: 'Permission groups of role "{name}"',
    code: 'Role code',
    codeHint:
      'Starts with a letter or digit and may contain letters, digits, dot, underscore, colon, or hyphen',
    create: 'New role',
    created: 'Role "{name}" was created',
    dataScope: 'Data scope',
    dataScopeHint:
      'Data scope is display-only for now: the role edit API does not accept this field yet, and the backend data-scope flow is still pending.',
    deleteConfirm:
      'Deletion cannot be undone and only unreferenced leaf roles can be removed.',
    deleteTitle: 'Delete role "{name}"?',
    edit: 'Edit role',
    empty: 'No matching roles',
    filterCode: 'Role code',
    filterName: 'Role name',
    menusEdit: 'Menu visibility',
    menusEmpty: 'No menu can be granted',
    menusHint:
      'Menu visibility is independent of API permissions: it decides which menus this role can see after signing in. Users of the role inherit these grants, so configuring them here prevents new accounts from signing in to an empty shell. Saving fully replaces the existing grants of this role; an empty selection clears them.',
    menusSave: 'Save menu visibility',
    menusSaved: 'Menu visibility of role "{name}" was saved',
    menusTitle: 'Menu visibility of role "{name}"',
    menusWildcard: 'All menus (wildcard)',
    menusWildcardHint:
      'The wildcard grants every enabled menu, and menus added later become visible automatically.',
    name: 'Role name',
    parent: 'Parent role',
    parentRoot: 'Top-level role',
    remark: 'Remark',
    reset: 'Reset',
    scope: 'Data scope',
    scopeEdit: 'Set data scope',
    scopeHint:
      'The data scope decides which records this role can read and write. Custom departments and subordinate-relationship scopes are not available yet: the required relations do not exist, and offering them would suggest a narrowing that cannot be enforced. A data scope only filters once the deployment enables the data policy of the matching resource, and an account with no usable scope (for example one without any role) fails closed and sees nothing.',
    scopeSave: 'Save data scope',
    scopeSaved: 'Data scope of role "{name}" was updated',
    scopeTitle: 'Set the data scope of role "{name}"',
    scopeAll: 'All data',
    scopeCurrentDept: 'Current department',
    scopeCustomDept: 'Custom departments',
    scopeDeptAndSub: 'Current and descendant departments',
    scopeSelf: 'Own records only',
    scopeSelfAndAllSub: 'Self and all subordinates',
    scopeSelfAndSub: 'Self and direct subordinates',
    scopeUnknown: 'Unknown scope',
    search: 'Search',
    sort: 'Order',
    status: 'Status',
    statusDisabled: 'Disabled',
    statusEnabled: 'Enabled',
    submit: 'Save',
    summary: '{total} top-level roles',
    updated: 'Role "{name}" was saved',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
