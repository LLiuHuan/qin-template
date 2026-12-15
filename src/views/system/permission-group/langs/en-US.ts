import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    permissionGroup: 'Permission groups',
  },
  systemPermissionGroup: {
    bindings: 'Subject bindings',
    bindingsHint:
      'Bind groups to user, role, or department subjects. Expiry is a Unix timestamp where 0 means permanent. Clearing every box removes all bindings.',
    bindingsSaved: 'Subject bindings were saved',
    childGroup: 'Add child group',
    code: 'Group code',
    codeHint:
      'Starts with a lowercase letter and may contain lowercase letters, digits, dot, underscore, colon, or hyphen; immutable after creation',
    create: 'New permission group',
    created: 'Permission group "{name}" was created',
    deleteConfirm:
      'Deletion cannot be undone and only groups without child groups or subject bindings can be removed.',
    deleteTitle: 'Delete permission group "{name}"?',
    description: 'Description',
    direct: 'Direct',
    edit: 'Edit permission group',
    expireAtPlaceholder: '0 = never expires',
    effective: 'Effective',
    empty: 'No permission groups yet',
    groupName: 'Group name',
    directAdd: 'Add permission',
    directDuplicate:
      'Duplicate permission codes found; remove the duplicates before saving.',
    directEmpty:
      'This subject has no direct permissions; saving with no rows clears them.',
    directExpireHint:
      'Expiry is a Unix timestamp where 0 means permanent; any other value must be in the future.',
    directExpired: 'Expired',
    directHint:
      'Direct permissions are independent of permission groups: DENY overrides every ALLOW in a multi-subject evaluation. Saving fully replaces the subject direct permissions, so every row must be valid.',
    directLoad: 'Load permissions',
    directMissing: 'No permission code selected',
    directPanel: 'Direct subject permissions',
    directSaved: 'Direct subject permissions were saved',
    directUnavailable: 'Code is not in the enabled permission pool',
    effectAllow: 'Allow',
    effectDeny: 'Deny',
    loadBindings: 'Load bindings',
    parent: 'Parent group',
    parentRoot: 'Top-level group',
    permissionCount: '{direct} direct / {effective} effective',
    permissionExtra: 'Codes outside the permission pool',
    permissionExtraHint:
      'These codes are not in the current permission pool (for example the super-administrator wildcard) and are preserved as-is when saving.',
    permissionHint:
      'Select the codes granted directly by this group; permissions inherited from the parent cannot be removed here.',
    permissionSearch: 'Search permission codes',
    permissions: 'Permissions',
    priority: 'Priority',
    save: 'Save',
    selectedCount: '{count} selected',
    status: 'Status',
    statusDisabled: 'Disabled',
    statusEnabled: 'Enabled',
    subjectDept: 'Department',
    subjectId: 'Subject ID',
    subjectRole: 'Role',
    subjectType: 'Subject type',
    subjectUser: 'User',
    updated: 'Permission group "{name}" was saved',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
