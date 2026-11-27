import type { LocaleMessages } from '@/locales/typing';

/**
 * 工作台页面语言包（静态示例版）。
 *
 * 生成器把工作台剪成「只展示、不请求接口」的静态页，原来的统计数据口径文案（环比、趋势图等）
 * 已经不再使用，这里一并替换，避免出现死键。
 */
export default {
  route: {
    workspace: '工作台',
  },
  dashboard: {
    welcome: '欢迎回来，{name}',
    intro:
      '这是生成器内置的静态工作台示例：数字与动态都是演示数据，接入后端后替换成自己的接口即可。',
    staticBadge: '静态示例',
    kpi: {
      orders: '今日订单',
      ordersHint: '较昨日 +12.5%',
      revenue: '本月收入',
      revenueHint: '较上月 +8.2%',
      users: '活跃用户',
      usersHint: '近 7 天去重登录',
      conversion: '转化率',
      conversionHint: '下单用户 / 访问用户',
    },
    quickStart: {
      title: '快速开始',
      description: '按下面的顺序熟悉这个后台模板，再把它改成自己的业务系统。',
      stepApiTitle: '1. 接入后端接口',
      stepApiDescription:
        '在 src/api 下按业务模块补充请求，开发环境用 .env 的 VITE_API_PROXY_URL 指向后端。',
      stepThemeTitle: '2. 调整主题',
      stepThemeDescription:
        '主色、圆角等 token 由 src/theme 统一注入，页面不要自行覆盖组件内部样式。',
      stepComponentTitle: '3. 复制组件用法',
      stepComponentDescription:
        '「组件演示」页整理了当前 UI 库的基础组件写法，可直接复制到业务页。',
    },
    activity: {
      title: '最近动态',
      description: '静态示例数据，接业务后换成审计日志或消息接口。',
      tagLogin: '登录',
      tagUser: '用户',
      tagSetting: '配置',
      tagDeploy: '发布',
      item1Title: '管理员登录成功',
      item1Description: '来自 127.0.0.1 · Chrome',
      item2Title: '新增用户「张三」',
      item2Description: '由 管理员 在用户管理中创建',
      item3Title: '更新站点配置',
      item3Description: '站点名称、Logo 与备案号已保存',
      item4Title: '前端产物发布完成',
      item4Description: '版本 v1.0.2 · 构建耗时 42 秒',
    },
  },
} satisfies LocaleMessages;
