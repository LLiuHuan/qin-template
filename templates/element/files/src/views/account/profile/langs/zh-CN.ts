import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    accountProfile: '个人中心',
  },
  account: {
    account: '登录账号',
    avatar: '头像地址',
    confirmPassword: '确认新密码',
    demoHint: '演示环境不会把表单写回后端。',
    demoSaved: '演示环境未接入接口',
    description: '个人简介',
    email: '邮箱',
    homePath: '默认首页',
    issueLength: '新密码长度必须在 6 到 72 个字节之间',
    issueMismatch: '两次输入的新密码不一致',
    issueOld: '请输入当前密码',
    issueSame: '新密码不能与当前密码相同',
    name: '昵称',
    newPassword: '新密码',
    noRole: '未分配角色',
    oldPassword: '当前密码',
    password: '修改密码',
    passwordHint:
      '修改密码只作用于当前登录账号，服务端会校验当前密码；新密码长度 6 到 72 个字节且不能与当前密码相同。',
    profile: '基本资料',
    profileHint:
      '这里只能修改当前登录账号的展示资料。账号本身、角色与部门归属由管理员在用户管理中维护。',
    savePassword: '修改密码',
    saveProfile: '保存资料',
  },
} satisfies LocaleMessages;
