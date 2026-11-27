<!--
  个人中心（antdv-next 版，静态示例）

  生成器把个人中心剪成「只看不改真数据」的演示页：
  - 账号信息来自会话 Store（useSessionStore），不再请求接口；
  - 基本资料 / 修改密码都是本地表单 state，提交时只提示「演示环境未接入接口」；
  - 页面不再 import @/api/**，原来的 UserAPI / notify 都已移除。

  实现约束（与生成器约定一致）：
  - 组件全部来自 antdv-next 并显式命名导入；message 通过 App.useApp() 取，
    用的是 App.vue 里 <AntApp> 提供的上下文实例，页面不再单独 app.use；
  - 不覆盖库外观：无 !important、无 :deep()、不写 .ant-* 内部类选择器，
    布局与间距只作用于自己的容器（Tailwind utility）；
  - antdv-next 的 Form 自己渲染 <form> 并接管提交事件，所以用 @finish 而不是
    @submit.prevent；提交按钮写 html-type="submit"，由 Form 触发表单校验；
  - 两个汉字的按钮文案统一用 <span> 包裹，避免 autoInsertSpace 拆开间距；
  - 自定义校验（两次新密码一致）必须调用 callback，否则字段会一直处于校验中。
-->
<script setup lang="ts">
import {
  App,
  Avatar,
  Button,
  Card,
  Descriptions,
  DescriptionsItem,
  Form,
  FormItem,
  Input,
  Tag,
} from 'antdv-next';
import { computed, reactive, watch } from 'vue';

import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'AccountProfilePage' });

/// message 必须通过 AntApp 上下文获取，静态导入的 message 拿不到页面主题与语言。
const { message } = App.useApp();

const sessionStore = useSessionStore();

interface ProfileForm {
  bio: string;
  email: string;
  nickName: string;
}

interface PasswordForm {
  confirmPassword: string;
  newPassword: string;
  oldPassword: string;
}

/** 本地表单 state：演示页只做前端校验，不会写回会话。 */
const profileForm = reactive<ProfileForm>({
  bio: '',
  email: '',
  nickName: '',
});

const passwordForm = reactive<PasswordForm>({
  confirmPassword: '',
  newPassword: '',
  oldPassword: '',
});

/// 只用正则做邮箱校验：antdv-next 的 Rule.type 是字面量联合，正则在各版本里都稳定。
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

const account = computed(() => sessionStore.user?.name ?? '');
const avatar = computed(() => sessionStore.user?.avatar ?? '');
const homePath = computed(() => sessionStore.user?.homePath ?? '');
const roles = computed(() => sessionStore.user?.roles ?? []);
const avatarFallback = computed(
  () => account.value.slice(0, 1).toUpperCase() || '?',
);

/**
 * 会话恢复是异步的：用户信息到位后把摘要同步进本地表单。
 * 只在会话用户变化时同步，输入过程中不会被打断。
 */
watch(
  () => sessionStore.user,
  (user) => {
    profileForm.nickName = user?.name ?? '';
    profileForm.email = user?.email ?? '';
    profileForm.bio = user?.description ?? '';
  },
  { immediate: true },
);

const nickNameRules = computed(() => [
  { message: $t('account.ruleNickName'), required: true },
  { max: 32, message: $t('account.ruleNickNameLength') },
]);

const emailRules = computed(() => [
  { message: $t('account.ruleEmail'), pattern: EMAIL_PATTERN },
]);

const oldPasswordRules = computed(() => [
  { message: $t('account.ruleOldPassword'), required: true },
]);

const newPasswordRules = computed(() => [
  { message: $t('account.ruleNewPassword'), required: true },
  { max: 72, message: $t('account.rulePasswordLength'), min: 6 },
]);

const confirmPasswordRules = computed(() => [
  { message: $t('account.ruleConfirmPassword'), required: true },
  {
    validator: (
      _rule: unknown,
      value: string,
      callback: (error?: string) => void,
    ) => {
      if (value === passwordForm.newPassword) {
        callback();
        return;
      }
      callback($t('account.rulePasswordMismatch'));
    },
  },
]);

/** 演示环境没有写接口：保存资料只给成功提示，页面状态保持不变。 */
function handleSaveProfile(): void {
  message.success($t('account.demoNotice'));
}

/** 改密码同理：提示后清空输入，避免密码留在页面上。 */
function handleSavePassword(): void {
  message.success($t('account.demoNotice'));
  passwordForm.oldPassword = '';
  passwordForm.newPassword = '';
  passwordForm.confirmPassword = '';
}
</script>

<template>
  <section class="mx-auto max-w-5xl space-y-4">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        {{ $t('route.accountProfile') }}
      </h1>
      <p class="text-muted-foreground mt-1 max-w-2xl text-sm leading-6">
        {{ $t('account.accountInfoHint') }}
      </p>
    </div>

    <Card :title="$t('account.accountInfo')">
      <div class="flex flex-wrap items-center gap-4">
        <Avatar :size="56" :src="avatar">{{ avatarFallback }}</Avatar>
        <div class="min-w-0">
          <p class="truncate text-base font-medium">
            {{ account || $t('user.defaultName') }}
          </p>
          <p v-if="homePath" class="text-muted-foreground mt-1 text-xs">
            {{ $t('account.homePath', { path: homePath }) }}
          </p>
        </div>
      </div>

      <Descriptions class="mt-4" :column="2" size="small" bordered>
        <DescriptionsItem :label="$t('account.account')">
          {{ account || '-' }}
        </DescriptionsItem>
        <DescriptionsItem :label="$t('account.userId')">
          {{ sessionStore.user?.id ?? '-' }}
        </DescriptionsItem>
        <DescriptionsItem :label="$t('account.email')">
          {{ sessionStore.user?.email || '-' }}
        </DescriptionsItem>
        <DescriptionsItem :label="$t('account.roles')">
          <template v-if="roles.length">
            <Tag v-for="role in roles" :key="role" color="blue">
              {{ role }}
            </Tag>
          </template>
          <span v-else class="text-muted-foreground">
            {{ $t('account.noRoles') }}
          </span>
        </DescriptionsItem>
      </Descriptions>
    </Card>

    <Card :title="$t('account.profile')">
      <p class="text-muted-foreground text-xs leading-5">
        {{ $t('account.profileHint') }}
      </p>

      <!-- 会话用户切换时重建表单，让初值跟着新用户走。 -->
      <Form
        :key="sessionStore.user?.id ?? 'anonymous'"
        class="mt-4"
        layout="vertical"
        :model="profileForm"
        @finish="handleSaveProfile"
      >
        <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <FormItem
            :label="$t('account.nickName')"
            name="nickName"
            :rules="nickNameRules"
          >
            <Input v-model:value="profileForm.nickName" :maxlength="32" />
          </FormItem>
          <FormItem
            :label="$t('account.email')"
            name="email"
            :rules="emailRules"
          >
            <Input
              v-model:value="profileForm.email"
              placeholder="name@example.com"
            />
          </FormItem>
          <FormItem class="sm:col-span-2" :label="$t('account.bio')" name="bio">
            <Input.TextArea
              v-model:value="profileForm.bio"
              :maxlength="200"
              :rows="3"
              show-count
            />
          </FormItem>
        </div>
        <Button html-type="submit" type="primary">
          <span>{{ $t('account.saveProfile') }}</span>
        </Button>
      </Form>
    </Card>

    <Card :title="$t('account.password')">
      <p class="text-muted-foreground text-xs leading-5">
        {{ $t('account.passwordHint') }}
      </p>

      <Form
        class="mt-4 max-w-xl"
        layout="vertical"
        :model="passwordForm"
        @finish="handleSavePassword"
      >
        <FormItem
          :label="$t('account.oldPassword')"
          name="oldPassword"
          :rules="oldPasswordRules"
        >
          <Input.Password
            v-model:value="passwordForm.oldPassword"
            autocomplete="current-password"
          />
        </FormItem>
        <FormItem
          :label="$t('account.newPassword')"
          name="newPassword"
          :rules="newPasswordRules"
        >
          <Input.Password
            v-model:value="passwordForm.newPassword"
            autocomplete="new-password"
          />
        </FormItem>
        <FormItem
          :label="$t('account.confirmPassword')"
          name="confirmPassword"
          :rules="confirmPasswordRules"
        >
          <Input.Password
            v-model:value="passwordForm.confirmPassword"
            autocomplete="new-password"
          />
        </FormItem>
        <Button html-type="submit" type="primary">
          <span>{{ $t('account.savePassword') }}</span>
        </Button>
      </Form>
    </Card>
  </section>
</template>
