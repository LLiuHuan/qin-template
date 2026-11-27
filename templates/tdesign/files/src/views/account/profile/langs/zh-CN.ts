import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    accountProfile: '个人中心',
  },
  account: {
    account: '登录账号',
    nickname: '昵称',
    nicknamePlaceholder: '请输入昵称',
    email: '邮箱',
    emailPlaceholder: '请输入邮箱',
    description: '个人简介',
    descriptionPlaceholder: '请输入个人简介',
    roles: '角色',
    rolesEmpty: '暂无角色',
    loginAt: '登录时间',
    loginAtHint: '演示值：取本次进入页面的时间。',
    profile: '基本资料',
    profileHint: '表单仅修改页面内的本地状态，不会提交到服务端。',
    saveProfile: '保存资料',
    password: '修改密码',
    passwordHint: '演示环境不校验密码规则，点击按钮只会清空输入并给出提示。',
    oldPassword: '当前密码',
    oldPasswordPlaceholder: '请输入当前密码',
    newPassword: '新密码',
    newPasswordPlaceholder: '请输入新密码',
    confirmPassword: '确认新密码',
    confirmPasswordPlaceholder: '请再次输入新密码',
    savePassword: '修改密码',
    demoNotice: '演示环境未接入接口',
  },
} satisfies LocaleMessages;
