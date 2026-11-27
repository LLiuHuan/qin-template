import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  demo: {
    subtitle:
      'These sections group the commonly used Element Plus controls by type so you can copy them into your own pages. Every value is demo data and interactions only touch local state.',
    sections: {
      button: {
        title: 'Buttons (ElButton)',
        description:
          'Five types plus plain, round, circle, icon-only, disabled and loading states.',
      },
      input: {
        title: 'Inputs (ElInput)',
        description:
          'Placeholder, disabled, clearable, password visibility toggle and a textarea.',
      },
      select: {
        title: 'Selects (ElSelect)',
        description:
          'Single and multiple dropdowns, where collapse-tags folds the selected items.',
      },
      choice: {
        title: 'Choice controls',
        description:
          'Checkbox, switch and radio group only change local state, nothing is submitted.',
      },
      tabs: {
        title: 'Tabs (ElTabs)',
        description:
          'Switch between three tabs; the content area follows the active one.',
      },
      table: {
        title: 'Table (ElTable) + pagination',
        description:
          'Five static rows with a tag-rendered status column and a display-only pager.',
      },
      tag: {
        title: 'Tags (ElTag)',
        description:
          'Five semantic colors, handy for status marks inside lists.',
      },
      card: {
        title: 'Cards (ElCard)',
        description:
          'A card provides header and footer slots and can be nested.',
      },
      empty: {
        title: 'Empty state (ElEmpty)',
        description:
          'Placeholder shown when there is no data; the default slot takes an action button.',
      },
      skeleton: {
        title: 'Skeleton (ElSkeleton)',
        description:
          'Loading placeholder; turn the switch off to reveal the real content.',
      },
      dialog: {
        title: 'Dialog (ElDialog) + confirm box',
        description:
          'ElDialog is toggled by v-model while ElMessageBox.confirm asks for confirmation.',
      },
      tooltip: {
        title: 'Tooltip (ElTooltip)',
        description: 'Shown on hover, in both light and dark effects.',
      },
      dropdown: {
        title: 'Dropdown (ElDropdown)',
        description:
          'Click to expand the menu; the command event reports the picked item.',
      },
    },
    button: {
      primary: 'Primary',
      success: 'Success',
      warning: 'Warning',
      danger: 'Danger',
      info: 'Info',
      plain: 'Plain',
      round: 'Round',
      withIcon: 'With icon',
      disabled: 'Disabled',
      loading: 'Loading',
    },
    input: {
      placeholder: 'Type something',
      clearable: 'Clearable',
      password: 'Enter your password',
      textarea: 'Enter a multi-line note',
    },
    select: {
      single: 'Pick one',
      multiple: 'Pick several',
      option1: 'Option one',
      option2: 'Option two',
      option3: 'Option three',
      option4: 'Option four',
    },
    choice: {
      checkbox: 'I accept the terms of service',
      switch: 'Enable notifications',
      radioA: 'Option A',
      radioB: 'Option B',
    },
    tabs: {
      overview: 'Overview',
      config: 'Settings',
      logs: 'Logs',
      overviewContent:
        'Overview tab copy. Replace it with your own business content.',
      configContent: 'Settings tab copy. Compose form controls as needed.',
      logsContent: 'Logs tab copy. Usually a table or a timeline lives here.',
    },
    table: {
      name: 'Name',
      role: 'Role',
      status: 'Status',
      createdAt: 'Created at',
      enabled: 'Enabled',
      disabled: 'Disabled',
    },
    tag: {
      primary: 'Primary',
      success: 'Success',
      info: 'Info',
      warning: 'Warning',
      danger: 'Danger',
    },
    card: {
      header: 'Card header',
      content:
        'The card body lives in the default slot, so descriptive copy works alongside the title.',
      footer: 'The card footer usually holds actions',
    },
    empty: {
      description: 'No data yet',
      action: 'Create a record',
      actionDone: 'The demo environment does not create a real record',
    },
    skeleton: {
      content: 'The real content shown once the skeleton finishes loading.',
      hint: 'Turn the switch below off to reveal this copy.',
      toggle: 'Toggle loading state',
    },
    dialog: {
      open: 'Open dialog',
      confirm: 'Ask for confirmation',
      title: 'Dialog title',
      content: 'Dialog body copy. Nothing is kept after the dialog is closed.',
      confirmed: 'Dialog confirmed',
    },
    messageBox: {
      title: 'Confirm action',
      message: 'Run this demo action?',
      confirmed: 'Confirmed',
      canceled: 'Canceled',
    },
    tooltip: {
      content: 'This is a tooltip',
      trigger: 'Hover me',
    },
    dropdown: {
      trigger: 'More actions',
      picked: 'Picked: {command}',
      edit: 'Edit',
      copy: 'Duplicate',
      delete: 'Delete',
    },
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
