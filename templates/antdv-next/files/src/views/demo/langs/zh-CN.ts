import type { LocaleMessages } from '@/locales/typing';

/**
 * 组件演示页语言包。
 *
 * `route.demo` 由生成器的 replacements 写入公共语言包，这里只维护页面自身的文案，
 * 避免同一个 key 在两处各写一份导致翻译漂移。
 */
export default {
  demo: {
    intro:
      '当前 UI 库是 antdv-next。下面按组件归类展示最常用的写法，说明里标出关键 props，可直接复制到业务页面。',
    note: '页面没有全局注册组件，全部显式命名导入；也没有覆盖组件内部样式，主题统一来自 src/theme。',
    button: {
      title: '按钮 Button',
      description:
        '通过 type / danger / ghost / dashed / disabled / loading 组合语义。两个汉字的文案用 span 包裹，避免 antdv-next 自动插入空格。',
      primary: '主要按钮',
      default: '默认按钮',
      dashed: '虚线按钮',
      text: '文字按钮',
      link: '链接按钮',
      danger: '危险按钮',
      ghost: '幽灵按钮',
      disabled: '禁用按钮',
      clickToLoad: '点击加载',
      block: '通栏按钮',
      variantDescription:
        'antdv-next 也支持用 color + variant 组合表达语义，下面这排只改外观不动 type。',
      variantOutlined: '描边 primary',
      variantSolid: '实心 primary',
      variantFilled: '浅填充 primary',
      variantDashed: '虚线 variant',
      variantText: '文字 variant',
      variantLink: '链接 variant',
    },
    input: {
      title: '输入框 Input',
      description:
        'allowClear 提供清空按钮，Input.Password 自带显隐切换，Input.TextArea 用 rows 控制初始高度。',
      placeholder: '请输入内容',
      disabledValue: '禁用状态的值',
      clearablePlaceholder: '输入后可以一键清空',
      passwordPlaceholder: '请输入密码',
      textareaPlaceholder: '多行文本，最多 200 个字符',
    },
    select: {
      title: '选择器 Select',
      description:
        '单选直接绑定 value；多选设置 mode="multiple"，绑定的值会变成数组。选项用 options 渲染并跟随语言切换。',
      single: '单选',
      singlePlaceholder: '请选择角色',
      multiple: '多选（mode="multiple"）',
      multiplePlaceholder: '请选择权限',
      roleAdmin: '管理员',
      roleEditor: '编辑',
      roleViewer: '只读',
      permRead: '查看',
      permWrite: '编辑',
      permAudit: '审计',
    },
    control: {
      title: '勾选与开关',
      description:
        'Checkbox、Switch、Radio 都是受控组件：复选组用 v-model:value，开关用 v-model:checked，单选组用 v-model:value。',
      checkbox: '复选框 Checkbox.Group',
      notice: '站内通知',
      email: '邮件通知',
      sms: '短信通知',
      switch: '开关 Switch',
      switchHint: '接收系统更新提醒',
      radio: '单选组 Radio.Group',
      radioDaily: '每天',
      radioWeekly: '每周',
      radioNever: '从不',
    },
    tabs: {
      title: '标签页 Tabs',
      description:
        '用 TabPane 声明式地写页签，activeKey 受控；内容较多的页面也可以改用 items 数组渲染。',
      overview: '概览',
      settings: '设置',
      logs: '日志',
      overviewContent:
        '概览页签的内容。默认切走的页签不会被销毁，需要重新挂载时加 destroyInactiveTabPane。',
      settingsContent: '设置页签的内容。',
      logsContent: '日志页签的内容。',
    },
    table: {
      title: '表格 Table 与分页 Pagination',
      description:
        '列定义放在 script 里用 computed 生成，表格本身不请求数据；分页器单独演示 total / pageSize / v-model:current。',
      name: '姓名',
      role: '角色',
      status: '状态',
      createdAt: '创建时间',
      statusEnabled: '启用',
      statusDisabled: '停用',
      row1Name: '张三',
      row2Name: '李四',
      row3Name: '王五',
      row4Name: '赵六',
      row5Name: '孙七',
      paginationHint: '共 {total} 条，每页 {size} 条',
    },
    tag: {
      title: '标签 Tag',
      description:
        '用 color 表达状态；bordered 设为 false 可以去掉边框，closable 需要自己监听 close 事件处理显示状态。',
      done: '已完成',
      processing: '进行中',
      pending: '待处理',
      failed: '已失败',
      default: '默认标签',
      closable: '可关闭标签',
      reset: '恢复标签',
    },
    card: {
      title: '卡片 Card',
      description:
        'Card 是页面分块的基础容器：hoverable 提供悬浮反馈，size="small" 收紧内边距，extra 插槽放右上角操作。',
      basic: '基础卡片',
      basicContent: '最简单的卡片内容。',
      hoverable: '可悬浮卡片',
      hoverableContent: '鼠标移入时出现阴影反馈。',
      compact: '带操作的紧凑卡片',
      compactContent: 'size="small" 配合 extra 插槽，适合信息密度高的页面。',
      extra: '更多',
    },
    empty: {
      title: '空状态 Empty',
      description:
        '列表没有数据时用 Empty 占位，描述文案可替换，默认插槽可以放一个引导操作。',
      emptyDescription: '暂无数据，先新建一条记录',
      action: '新建记录',
      created: '演示环境未接入接口',
    },
    skeleton: {
      title: '骨架屏 Skeleton',
      description:
        '数据加载期间用 Skeleton 占位，active 会播放动画；也可以用 title、paragraph.rows 控制占位结构。',
    },
    modal: {
      title: '对话框 Modal 与气泡确认 Popconfirm',
      description:
        'Modal 用 v-model:open 控制显隐，ok / cancel 事件自己处理；Popconfirm 适合删除这类轻量二次确认。',
      open: '打开对话框',
      dialogTitle: '示例对话框',
      dialogContent:
        '这是一个受控的对话框：点击确定会关闭并提示保存结果，点击取消只关闭。',
      dialogOk: '保存',
      dialogCancel: '取消',
      saved: '演示环境未接入接口',
      confirmTitle: '确认删除这条记录？',
      confirmDescription: '删除后不可恢复，这里只演示交互。',
      confirmOk: '删除',
      confirmCancel: '取消',
      deleted: '演示环境未接入接口',
    },
    tooltip: {
      title: '文字提示 Tooltip',
      description:
        'hover 时展示补充说明，适合图标按钮这类自身信息量不够的元素。',
      trigger: '悬浮查看',
      hint: '这是一段补充说明',
    },
    dropdown: {
      title: '下拉菜单 Dropdown',
      description:
        "用 menu prop 传 items 数组声明菜单项（antdv-next 没有 #overlay 插槽），点击结果从组件的 {'@'}menu-click 拿到 key。",
      trigger: '更多操作',
      profile: '个人中心',
      settings: '系统设置',
      logout: '退出登录',
      clicked: '点击了「{item}」',
    },
  },
} satisfies LocaleMessages;
