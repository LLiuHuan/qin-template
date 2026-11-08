import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    dict: 'Dictionaries',
  },
  systemDict: {
    addChildType: 'Add child type',
    builtin: 'Built-in',
    builtinHint:
      'Built-in dictionaries are registered in code and read-only here. Change the built-in definition instead of editing this entry.',
    code: 'Type code',
    codeHint:
      'The code is used by APIs and option lookups; changing it after creation is not recommended.',
    createItem: 'New dictionary item',
    createType: 'New dictionary type',
    css: 'Custom style',
    cssHint:
      'Optional class or inline style used when the frontend renders it.',
    deleteItemConfirm:
      'The option disappears from every option lookup and cannot be restored.',
    deleteItemTitle: 'Delete dictionary item "{name}"?',
    deleteTypeConfirm:
      'Make sure no business data depends on this type; deletion cannot be undone.',
    deleteTypeTitle: 'Delete dictionary type "{name}"?',
    deleted: 'Deleted',
    editItem: 'Edit dictionary item',
    editType: 'Edit dictionary type',
    emptyItems: 'This dictionary type has no items yet',
    emptyTypes: 'No manageable dictionary types',
    isDefault: 'Default option',
    itemSaved: 'Dictionary item saved',
    label: 'Label',
    name: 'Type name',
    parentType: 'Parent type',
    pickType: 'Select a dictionary type on the left first',
    remark: 'Remark',
    reset: 'Reset',
    rootType: 'Top-level type',
    search: 'Search',
    sort: 'Sort',
    status: 'Status',
    statusAll: 'All statuses',
    statusDisabled: 'Disabled',
    statusEnabled: 'Enabled',
    summary: '{total} dictionary items',
    tag: 'Display style',
    tagNone: 'None',
    typeSaved: 'Dictionary type saved',
    types: 'Dictionary types',
    value: 'Value',
    yes: 'Yes',
  },
} satisfies LocaleMessages;
