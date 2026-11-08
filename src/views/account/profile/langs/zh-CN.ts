import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    accountProfile: '个人中心',
  },
  account: {
    account: '登录账号',
    avatar: '头像地址',
    homePath: '登录后默认进入 {path}',
    issueLength: '新密码长度必须在 6 到 72 个字节之间',
    issueMismatch: '两次输入的新密码不一致',
    issueOld: '请输入当前密码',
    issueSame: '新密码不能与当前密码相同',
    newPassword: '新密码',
    oldPassword: '当前密码',
    password: '修改密码',
    passwordHint:
      '修改密码只作用于当前登录账号，服务端会校验当前密码；新密码长度 6 到 72 个字节且不能与当前密码相同。',
    passwordSaved: '密码已修改',
    profile: '基本资料',
    profileHint:
      '这里只能修改当前登录账号的展示资料。账号本身、角色与部门归属由管理员在用户管理中维护。',
    profileSaved: '资料已保存',
    savePassword: '修改密码',
    saveProfile: '保存资料',
  },
} satisfies LocaleMessages;
