import type { LocaleMessages } from '@/locales/typing';

export default {
  demo: {
    subtitle:
      '这些分区把 element-plus 的常用控件按类型摆在一起，方便复制到自己的业务页面；所有数据都是演示数据，交互只改本地状态。',
    sections: {
      button: {
        title: '按钮 ElButton',
        description:
          '五种 type、plain、round、circle、带图标、disabled 与 loading 状态。',
      },
      input: {
        title: '输入框 ElInput',
        description: '占位提示、禁用、可清空、密码可见切换，以及多行文本域。',
      },
      select: {
        title: '选择器 ElSelect',
        description: '单选下拉与多选下拉，多选用 collapse-tags 折叠已选项。',
      },
      choice: {
        title: '选择控件',
        description: '复选框、开关与单选组都只改本地状态，不提交后端。',
      },
      tabs: {
        title: '标签页 ElTabs',
        description: '三个页签来回切换，内容区随激活页签替换。',
      },
      table: {
        title: '表格 ElTable + 分页',
        description: '5 行静态数据，状态列用标签渲染，底部分页只作展示。',
      },
      tag: {
        title: '标签 ElTag',
        description: '五种语义色，用于列表里的状态标记。',
      },
      card: {
        title: '卡片 ElCard',
        description: '卡片支持 header 与 footer 插槽，可以嵌套使用。',
      },
      empty: {
        title: '空状态 ElEmpty',
        description: '没有数据时的占位块，默认插槽可以放操作按钮。',
      },
      skeleton: {
        title: '骨架屏 ElSkeleton',
        description: '加载中的占位动画，关掉开关就能看到真实内容。',
      },
      dialog: {
        title: '对话框 ElDialog + 确认框',
        description:
          'ElDialog 用 v-model 控制显隐，ElMessageBox.confirm 用于二次确认。',
      },
      tooltip: {
        title: '文字提示 ElTooltip',
        description: '悬停触发，浅色与深色两种效果。',
      },
      dropdown: {
        title: '下拉菜单 ElDropdown',
        description: '点击展开菜单，command 事件回传选中项。',
      },
    },
    button: {
      primary: '主要按钮',
      success: '成功按钮',
      warning: '警告按钮',
      danger: '危险按钮',
      info: '信息按钮',
      plain: '朴素按钮',
      round: '圆角按钮',
      withIcon: '带图标',
      disabled: '禁用按钮',
      loading: '加载中',
    },
    input: {
      placeholder: '请输入内容',
      clearable: '可清空',
      password: '请输入密码',
      textarea: '请输入多行说明',
    },
    select: {
      single: '请选择',
      multiple: '可多选',
      option1: '选项一',
      option2: '选项二',
      option3: '选项三',
      option4: '选项四',
    },
    choice: {
      checkbox: '同意服务条款',
      switch: '启用通知',
      radioA: '选项 A',
      radioB: '选项 B',
    },
    tabs: {
      overview: '概览',
      config: '配置',
      logs: '日志',
      overviewContent: '概览页签的说明文字，换成你自己的业务内容即可。',
      configContent: '配置页签的说明文字，表单控件可以按需组合。',
      logsContent: '日志页签的说明文字，通常放表格或时间线。',
    },
    table: {
      name: '姓名',
      role: '角色',
      status: '状态',
      createdAt: '创建时间',
      enabled: '启用',
      disabled: '停用',
    },
    tag: {
      primary: '主要',
      success: '成功',
      info: '信息',
      warning: '警告',
      danger: '危险',
    },
    card: {
      header: '卡片标题',
      content: '卡片正文放在默认插槽里，说明文字可以和标题一起使用。',
      footer: '卡片底部常用作操作区',
    },
    empty: {
      description: '暂无数据',
      action: '创建一条记录',
      actionDone: '演示环境不会真的创建记录',
    },
    skeleton: {
      content: '骨架屏加载完成后显示的真实内容。',
      hint: '关掉下面的开关即可看到这段内容。',
      toggle: '切换加载状态',
    },
    dialog: {
      open: '打开对话框',
      confirm: '二次确认',
      title: '对话框标题',
      content: '对话框正文，关闭后不会保留任何状态。',
      confirmed: '对话框已确认',
    },
    messageBox: {
      title: '操作确认',
      message: '确定要执行这个演示操作吗？',
      confirmed: '已确认',
      canceled: '已取消',
    },
    tooltip: {
      content: '这是一段提示文字',
      trigger: '悬停查看',
    },
    dropdown: {
      trigger: '更多操作',
      picked: '选择了：{command}',
      edit: '编辑',
      copy: '复制',
      delete: '删除',
    },
  },
} satisfies LocaleMessages;
