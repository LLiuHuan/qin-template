import type { LocaleMessages } from '@/locales/typing';

/**
 * 个人中心语言包（静态示例版）。
 *
 * 演示页不再调用用户接口，文案从「账号维护」改成「只读展示 + 本地表单」，
 * 原来的 issue* / profileSaved / passwordSaved 等接口反馈文案已移除。
 */
export default {
  route: {
    accountProfile: '个人中心',
  },
  account: {
    account: '登录账号',
    accountInfo: '账号信息',
    accountInfoHint: '账号信息来自当前登录会话，演示环境不会提交修改。',
    bio: '个人简介',
    confirmPassword: '确认新密码',
    demoNotice: '演示环境未接入接口',
    email: '邮箱',
    homePath: '登录后默认进入 {path}',
    newPassword: '新密码',
    nickName: '昵称',
    noRoles: '暂无角色',
    oldPassword: '当前密码',
    password: '修改密码',
    passwordHint:
      '演示页只做前端校验：两次新密码一致、长度 6 到 72 个字符；提交后不会写入后端。',
    profile: '基本资料',
    profileHint:
      '这里只能修改展示资料。真实项目里由后端校验并保存，本页仅演示 antdv-next Form 的用法。',
    roles: '角色',
    ruleConfirmPassword: '请再次输入新密码',
    ruleEmail: '邮箱格式不正确',
    ruleNewPassword: '请输入新密码',
    ruleNickName: '请输入昵称',
    ruleNickNameLength: '昵称长度不能超过 32 个字符',
    ruleOldPassword: '请输入当前密码',
    rulePasswordLength: '新密码长度需要在 6 到 72 个字符之间',
    rulePasswordMismatch: '两次输入的新密码不一致',
    savePassword: '修改密码',
    saveProfile: '保存资料',
    userId: '用户 ID',
  },
} satisfies LocaleMessages;
