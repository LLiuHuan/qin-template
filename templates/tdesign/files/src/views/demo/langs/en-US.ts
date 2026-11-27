import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  demo: {
    description:
      'This page showcases the bundled tdesign-vue-next components. Every interaction here is a local demo.',
    sections: {
      buttons: {
        title: 'Button',
        desc: 'Control the button with theme, variant, shape, size, disabled and loading.',
      },
      inputs: {
        title: 'Input',
        desc: 'TInput supports placeholder, clearable, disabled and password type.',
      },
      textarea: {
        title: 'Textarea',
        desc: 'TTextarea is used for multi-line text with maxlength and a live character count.',
      },
      selects: {
        title: 'Select',
        desc: 'TSelect in single and multiple mode, where min-collapsed-num folds the tags.',
      },
      toggles: {
        title: 'Checkbox, switch and radio',
        desc: 'Common usages of TCheckbox, TSwitch and TRadioGroup.',
      },
      tabs: {
        title: 'Tabs',
        desc: 'TTabs with TTabPanel switches content in the same area.',
      },
      table: {
        title: 'Data table and pagination',
        desc: 'TTable renders five static rows and TPagination pages through them.',
      },
      tags: {
        title: 'Tag',
        desc: 'Tags with different semantic themes and shapes for status or categories.',
      },
      card: {
        title: 'Card',
        desc: 'TCard can be nested, with a title, hover shadow and footer actions.',
      },
      empty: {
        title: 'Empty',
        desc: 'Use TEmpty as a placeholder when there is no data.',
      },
      skeleton: {
        title: 'Skeleton',
        desc: 'Use TSkeleton while loading to keep the layout stable.',
      },
      dialogs: {
        title: 'Dialog and confirmation',
        desc: 'TDialog shows a modal dialog, TPopconfirm confirms a dangerous action.',
      },
      tooltip: {
        title: 'Tooltip',
        desc: 'TTooltip shows extra information on hover.',
      },
      dropdown: {
        title: 'Dropdown',
        desc: 'Click the button to open a TDropdown menu and echo the selected action.',
      },
    },
    buttons: {
      default: 'Default',
      primary: 'Primary',
      success: 'Success',
      warning: 'Warning',
      danger: 'Danger',
      small: 'Small',
      medium: 'Medium',
      large: 'Large',
      disabled: 'Disabled',
      loading: 'Loading',
      outline: 'Outline',
      dashed: 'Dashed',
      text: 'Text',
      round: 'Round',
      circle: 'Circle',
    },
    inputs: {
      placeholder: 'Please enter some content',
      clearable: 'Clearable input',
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
      switchLabel: 'Receive system notifications',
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
      success: 'Success',
      warning: 'Warning',
      danger: 'Danger',
      outline: 'Outline',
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
      content: 'This is a tooltip from tdesign-vue-next.',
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
