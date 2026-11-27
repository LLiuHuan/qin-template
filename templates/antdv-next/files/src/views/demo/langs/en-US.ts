import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  demo: {
    intro:
      'This project uses antdv-next. The cards below group the most common patterns of each component, with the important props called out, so they can be copied into business pages.',
    note: 'Components are imported explicitly instead of being registered globally, and no component internals are overridden: the theme always comes from src/theme.',
    button: {
      title: 'Button',
      description:
        'Combine type / variant / color / danger / ghost / disabled / loading for different semantics. Wrap two-character labels in a span so the default autoInsertSpace of antdv-next does not split them.',
      primary: 'Primary',
      default: 'Default',
      dashed: 'Dashed',
      text: 'Text',
      link: 'Link',
      danger: 'Danger',
      ghost: 'Ghost',
      disabled: 'Disabled',
      clickToLoad: 'Click to load',
      block: 'Block button',
      variantDescription:
        'antdv-next also accepts a color + variant combination for extra semantics; this row only changes the look, not the type.',
      variantOutlined: 'Outlined primary',
      variantSolid: 'Solid primary',
      variantFilled: 'Filled primary',
      variantDashed: 'Dashed variant',
      variantText: 'Text variant',
      variantLink: 'Link variant',
    },
    input: {
      title: 'Input',
      description:
        'allowClear adds a clear button, Input.Password toggles visibility, and Input.TextArea uses rows to set its initial height.',
      placeholder: 'Type something',
      disabledValue: 'Value of a disabled input',
      clearablePlaceholder: 'Type to enable the clear button',
      passwordPlaceholder: 'Password',
      textareaPlaceholder: 'Multi-line text, up to 200 characters',
    },
    select: {
      title: 'Select',
      description:
        'A single select binds one value; set mode="multiple" for a multi select whose bound value becomes an array. Options are rendered from a computed list so labels follow the locale.',
      single: 'Single select',
      singlePlaceholder: 'Choose a role',
      multiple: 'Multiple (mode="multiple")',
      multiplePlaceholder: 'Choose permissions',
      roleAdmin: 'Administrator',
      roleEditor: 'Editor',
      roleViewer: 'Viewer',
      permRead: 'Read',
      permWrite: 'Write',
      permAudit: 'Audit',
    },
    control: {
      title: 'Checkbox, Switch and Radio',
      description:
        'All three are controlled components: checkbox groups use v-model:value, switches use v-model:checked, radio groups use v-model:value.',
      checkbox: 'Checkbox.Group',
      notice: 'In-app notice',
      email: 'Email',
      sms: 'SMS',
      switch: 'Switch',
      switchHint: 'Receive update reminders',
      radio: 'Radio.Group',
      radioDaily: 'Daily',
      radioWeekly: 'Weekly',
      radioNever: 'Never',
    },
    tabs: {
      title: 'Tabs',
      description:
        'Declare panes with TabPane and control activeKey. Pages with many tabs can render from an items array instead.',
      overview: 'Overview',
      settings: 'Settings',
      logs: 'Logs',
      overviewContent:
        'Content of the overview tab. Hidden tabs stay mounted by default; add destroyInactiveTabPane to unmount them.',
      settingsContent: 'Content of the settings tab.',
      logsContent: 'Content of the logs tab.',
    },
    table: {
      title: 'Table and Pagination',
      description:
        'Columns are built in script with computed, and the table itself does not fetch data. The pagination component below demonstrates total / pageSize / v-model:current separately.',
      name: 'Name',
      role: 'Role',
      status: 'Status',
      createdAt: 'Created at',
      statusEnabled: 'Enabled',
      statusDisabled: 'Disabled',
      row1Name: 'Alice Chen',
      row2Name: 'Bob Li',
      row3Name: 'Carol Wang',
      row4Name: 'David Zhao',
      row5Name: 'Erin Sun',
      paginationHint: '{total} rows in total, {size} rows per page',
    },
    tag: {
      title: 'Tag',
      description:
        'Use color for status; bordered false removes the border, and closable requires listening to the close event to keep the visibility state.',
      done: 'Done',
      processing: 'In progress',
      pending: 'Pending',
      failed: 'Failed',
      default: 'Default tag',
      closable: 'Closable tag',
      reset: 'Restore tag',
    },
    card: {
      title: 'Card',
      description:
        'Card is the base container of a page: hoverable adds hover feedback, size="small" tightens padding, and the extra slot holds top-right actions.',
      basic: 'Basic card',
      basicContent: 'The simplest card content.',
      hoverable: 'Hoverable card',
      hoverableContent: 'A shadow appears on hover.',
      compact: 'Compact card with actions',
      compactContent:
        'size="small" together with the extra slot fits information-dense pages.',
      extra: 'More',
    },
    empty: {
      title: 'Empty',
      description:
        'Use Empty when a list has no data. The description can be replaced and the default slot can hold a call to action.',
      emptyDescription: 'No data yet. Create the first record.',
      action: 'Create',
      created: 'The demo environment has no backend yet',
    },
    skeleton: {
      title: 'Skeleton',
      description:
        'Use Skeleton while data loads; active plays the animation, and title / paragraph.rows control the placeholder structure.',
    },
    modal: {
      title: 'Modal and Popconfirm',
      description:
        'Modal is controlled with v-model:open and exposes ok / cancel events. Popconfirm suits lightweight confirmations such as deleting a row.',
      open: 'Open dialog',
      dialogTitle: 'Example dialog',
      dialogContent:
        'This is a controlled dialog: OK closes it and reports the save result, cancel only closes it.',
      dialogOk: 'Save',
      dialogCancel: 'Cancel',
      saved: 'The demo environment has no backend yet',
      confirmTitle: 'Delete this record?',
      confirmDescription:
        'This cannot be undone; the interaction is all it demonstrates.',
      confirmOk: 'Delete',
      confirmCancel: 'Cancel',
      deleted: 'The demo environment has no backend yet',
    },
    tooltip: {
      title: 'Tooltip',
      description:
        'Shows extra information on hover, handy for icon-only buttons that carry too little context on their own.',
      trigger: 'Hover me',
      hint: 'This is some extra context',
    },
    dropdown: {
      title: 'Dropdown',
      description:
        'Pass an items array through the menu prop (antdv-next has no #overlay slot) and read the clicked key from the menu-click event.',
      trigger: 'More actions',
      profile: 'Profile',
      settings: 'Settings',
      logout: 'Sign out',
      clicked: 'Clicked "{item}"',
    },
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
