import type { LocaleMessages } from '@/locales/typing';

export default {
  demo: {
    description:
      '本页集中展示模板内置的 tdesign-vue-next 组件用法，所有交互均为本地演示。',
    sections: {
      buttons: {
        title: '按钮',
        desc: '通过 theme、variant、shape、size、disabled、loading 控制按钮形态。',
      },
      inputs: {
        title: '输入框',
        desc: 'TInput 支持占位提示、一键清空、禁用与密码类型。',
      },
      textarea: {
        title: '多行输入',
        desc: 'TTextarea 用于多行文本输入，并通过 maxlength 限制与统计字数。',
      },
      selects: {
        title: '选择器',
        desc: 'TSelect 单选与多选，多选可用 min-collapsed-num 控制折叠数量。',
      },
      toggles: {
        title: '复选、开关与单选',
        desc: 'TCheckbox、TSwitch 与 TRadioGroup 的常见用法。',
      },
      tabs: {
        title: '标签页',
        desc: 'TTabs 配合 TTabPanel 切换同一区域内的内容。',
      },
      table: {
        title: '数据表格与分页',
        desc: 'TTable 展示 5 行静态数据，配合 TPagination 翻页查看。',
      },
      tags: {
        title: '标签',
        desc: '不同语义主题与形状的 TTag，用于标识状态或分类。',
      },
      card: {
        title: '卡片',
        desc: 'TCard 可以嵌套使用，并支持标题、悬浮阴影与底部操作区。',
      },
      empty: {
        title: '空状态',
        desc: '数据为空时使用 TEmpty 给出占位提示。',
      },
      skeleton: {
        title: '骨架屏',
        desc: '加载过程中使用 TSkeleton 占位，避免页面布局跳动。',
      },
      dialogs: {
        title: '对话框与二次确认',
        desc: 'TDialog 展示模态对话框，TPopconfirm 用于危险操作的二次确认。',
      },
      tooltip: {
        title: '文字提示',
        desc: '悬停时通过 TTooltip 展示补充说明。',
      },
      dropdown: {
        title: '下拉菜单',
        desc: '点击按钮展开 TDropdown 菜单，选择后回显操作结果。',
      },
    },
    buttons: {
      default: '默认',
      primary: '主要',
      success: '成功',
      warning: '警告',
      danger: '危险',
      small: '小',
      medium: '中',
      large: '大',
      disabled: '禁用',
      loading: '加载中',
      outline: '描边',
      dashed: '虚线',
      text: '文字',
      round: '圆角',
      circle: '圆形',
    },
    inputs: {
      placeholder: '请输入内容',
      clearable: '带一键清空',
      disabled: '禁用输入框',
      disabledValue: '禁用状态',
      password: '请输入密码',
    },
    textarea: {
      placeholder: '请输入多行文本',
      length: '当前字数：{count}',
    },
    selects: {
      single: '单选',
      multiple: '多选',
      frontend: '前端开发',
      backend: '后端开发',
      design: '产品设计',
    },
    toggles: {
      checkbox: '复选框',
      checkboxLabel: '同意服务条款',
      switch: '开关',
      switchLabel: '接收系统通知',
      on: '开启',
      off: '关闭',
      radio: '单选',
      vue: 'Vue',
      react: 'React',
      angular: 'Angular',
    },
    tabs: {
      overview: '概览',
      overviewContent: '概览面板：用于展示当前模块的关键信息汇总。',
      usage: '用法',
      usageContent: '用法面板：可以放置组件示例、代码片段或操作说明。',
      settings: '设置',
      settingsContent: '设置面板：用于承载与当前模块相关的配置项。',
    },
    table: {
      id: '编号',
      name: '姓名',
      department: '部门',
      status: '状态',
      updatedAt: '更新时间',
      active: '启用',
      paused: '停用',
      total: '共 {total} 条',
      departments: {
        rd: '研发中心',
        design: '产品设计',
        marketing: '市场运营',
        success: '客户成功',
        data: '数据平台',
      },
    },
    tags: {
      default: '默认',
      primary: '主要',
      success: '成功',
      warning: '警告',
      danger: '危险',
      outline: '描边',
      round: '圆角',
    },
    card: {
      title: '卡片标题',
      content: '这里是卡片内容，可以放置文本、表格或其它组件。',
      footer: '查看详情',
    },
    empty: {
      description: '暂无数据',
    },
    dialogs: {
      openModal: '打开对话框',
      popconfirmTrigger: '删除记录',
      popconfirmContent: '确定删除这条记录吗？',
      deleted: '已执行删除操作（仅演示，不会真正删除数据）。',
      modalTitle: '示例对话框',
      modalContent: '这里是对话框内容，通常用于表单填写或信息确认。',
      cancel: '取消',
      confirm: '确认',
    },
    tooltip: {
      trigger: '悬停查看提示',
      content: '这是一条来自 tdesign-vue-next 的文字提示。',
    },
    dropdown: {
      trigger: '打开下拉菜单',
      edit: '编辑',
      duplicate: '复制',
      archive: '归档',
      selected: '已选择操作：{action}',
    },
  },
} satisfies LocaleMessages;
