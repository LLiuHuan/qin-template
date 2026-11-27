import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  demo: {
    description:
      'This page showcases the bundled naive-ui components. Every interaction here is a local demo.',
    sections: {
      buttons: {
        title: 'Button',
        desc: 'Control the button with type, size, disabled, loading, ghost, text and dashed.',
      },
      inputs: {
        title: 'Input',
        desc: 'Supports placeholder, disabled, clearable and password visibility toggling.',
      },
      textarea: {
        title: 'Textarea',
        desc: 'Use type="textarea" for multi-line text and count the characters live.',
      },
      selects: {
        title: 'Select',
        desc: 'Single and multiple selectors, both can clear the current selection.',
      },
      toggles: {
        title: 'Checkbox, switch and radio',
        desc: 'Common usages of NCheckbox, NSwitch and NRadioGroup.',
      },
      tabs: {
        title: 'Tabs',
        desc: 'NTabs with NTabPane switches content in the same area.',
      },
      table: {
        title: 'Data table and pagination',
        desc: 'NDataTable renders five static rows and NPagination pages through them.',
      },
      tags: {
        title: 'Tag',
        desc: 'Tags with different semantic colors and shapes for status or categories.',
      },
      card: {
        title: 'Card',
        desc: 'NCard can be nested, with a title, hoverable effect and footer actions.',
      },
      empty: {
        title: 'Empty',
        desc: 'Use NEmpty as a placeholder when there is no data.',
      },
      skeleton: {
        title: 'Skeleton',
        desc: 'Use NSkeleton while loading to keep the layout stable.',
      },
      dialogs: {
        title: 'Dialog and confirmation',
        desc: 'NModal shows a modal dialog, NPopconfirm confirms a dangerous action.',
      },
      tooltip: {
        title: 'Tooltip',
        desc: 'NTooltip shows extra information on hover.',
      },
      dropdown: {
        title: 'Dropdown',
        desc: 'Click the button to open an NDropdown menu and echo the selected action.',
      },
    },
    buttons: {
      default: 'Default',
      primary: 'Primary',
      info: 'Info',
      success: 'Success',
      warning: 'Warning',
      error: 'Error',
      small: 'Small',
      medium: 'Medium',
      large: 'Large',
      disabled: 'Disabled',
      loading: 'Loading',
      ghost: 'Ghost',
      text: 'Text',
      dashed: 'Dashed',
    },
    inputs: {
      placeholder: 'Please enter some content',
      disabled: 'Disabled input',
      disabledValue: 'Disabled value',
      password: 'Please enter a password',
    },
    textarea: {
      placeholder: 'Please enter multiple lines',
      length: 'Characters: {count}',
    },
    selects: {
      single: 'Single select',
      multiple: 'Multiple select',
      frontend: 'Frontend',
      backend: 'Backend',
      design: 'Product design',
    },
    toggles: {
      checkbox: 'Checkbox',
      checkboxLabel: 'I agree to the terms of service',
      switch: 'Switch',
      on: 'On',
      off: 'Off',
      radio: 'Radio',
      vue: 'Vue',
      react: 'React',
      angular: 'Angular',
    },
    tabs: {
      overview: 'Overview',
      overviewContent:
        'Overview panel: a summary of the key information of the current module.',
      usage: 'Usage',
      usageContent:
        'Usage panel: put component examples, code snippets or instructions here.',
      settings: 'Settings',
      settingsContent:
        'Settings panel: holds the configuration related to the current module.',
    },
    table: {
      id: 'ID',
      name: 'Name',
      department: 'Department',
      status: 'Status',
      updatedAt: 'Updated at',
      active: 'Active',
      paused: 'Paused',
      total: '{total} rows in total',
      departments: {
        rd: 'R&D center',
        design: 'Product design',
        marketing: 'Marketing',
        success: 'Customer success',
        data: 'Data platform',
      },
    },
    tags: {
      default: 'Default',
      primary: 'Primary',
      info: 'Info',
      success: 'Success',
      warning: 'Warning',
      error: 'Error',
      round: 'Round',
    },
    card: {
      title: 'Card title',
      content:
        'This is the card content. It can hold text, tables or other components.',
      footer: 'View details',
    },
    empty: {
      description: 'No data',
    },
    dialogs: {
      openModal: 'Open dialog',
      popconfirmTrigger: 'Delete record',
      popconfirmContent: 'Delete this record?',
      deleted: 'The delete action ran (demo only, no data is removed).',
      modalTitle: 'Example dialog',
      modalContent:
        'This is the dialog content, usually used for forms or confirmation.',
      cancel: 'Cancel',
      confirm: 'Confirm',
    },
    tooltip: {
      trigger: 'Hover to see the tooltip',
      content: 'This is a tooltip from naive-ui.',
    },
    dropdown: {
      trigger: 'Open dropdown',
      edit: 'Edit',
      duplicate: 'Duplicate',
      archive: 'Archive',
      selected: 'Selected action: {action}',
    },
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
