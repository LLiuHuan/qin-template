import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    config: '系统配置',
  },
  systemConfig: {
    arrayHint: '多个值用英文逗号分隔',
    empty:
      '该分组在数据库里还没有已声明的配置项。后端只允许更新已声明的键，因此这里不提供凭空新增。',
    groupBasic: '基础配置',
    groupGeo: '地理配置',
    groupHint:
      '配置项来自数据库已声明的键，页面不提供新增或删除；保存时只提交本次改动过的键。',
    groupLogin: '登录配置',
    groupSms: '短信配置',
    groupSmtp: '邮件配置',
    groupUpload: '上传配置',
    groupWechat: '微信配置',
    noChanges: '没有需要保存的修改',
    reload: '重新加载',
    reset: '撤销修改',
    save: '保存配置',
    saved: '已保存 {count} 项配置',
    secret: '敏感',
    secretHint: '留空表示不修改；输入新值才会覆盖，旧值不会被回写。',
  },
} satisfies LocaleMessages;
