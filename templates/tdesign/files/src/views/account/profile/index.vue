<script setup lang="ts">
import type { DirectiveBinding } from 'vue';

import {
  Button,
  Card,
  Input,
  MessagePlugin,
  Tag,
  Textarea,
} from 'tdesign-vue-next';
import { computed, reactive } from 'vue';

import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'AccountProfilePage' });

/**
 * TInput / TTextarea 的 $attrs 落在包裹层，真实表单元素没有 id。
 * 这里用局部指令在挂载后写入，保证 label 的 for 能指到控件。
 */
const vTdInputId = {
  mounted(el: HTMLElement, binding: DirectiveBinding<string>): void {
    const field = el.querySelector('input, textarea');
    if (field) field.setAttribute('id', binding.value);
  },
};

const userStore = useSessionStore();

const nickname = computed(() => userStore.user?.name ?? '');
const loginAccount = computed(
  () => userStore.loginAccount || userStore.user?.name || '—',
);
const roles = computed(() => userStore.user?.roles ?? []);
const loginTime = formatDateTime(new Date());

const profileForm = reactive({
  nickname: userStore.user?.name ?? '',
  email: userStore.user?.email ?? '',
  description: userStore.user?.description ?? '',
});

const passwordForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
});

function padNumber(value: number): string {
  return String(value).padStart(2, '0');
}

function formatDateTime(date: Date): string {
  const datePart = [
    date.getFullYear(),
    padNumber(date.getMonth() + 1),
    padNumber(date.getDate()),
  ].join('-');
  const timePart = [
    padNumber(date.getHours()),
    padNumber(date.getMinutes()),
  ].join(':');

  return `${datePart} ${timePart}`;
}

/** 演示环境：只改本地状态，不发请求。 */
function handleSaveProfile(): void {
  MessagePlugin.success($t('account.demoNotice'));
}

function handleChangePassword(): void {
  passwordForm.oldPassword = '';
  passwordForm.newPassword = '';
  passwordForm.confirmPassword = '';
  MessagePlugin.success($t('account.demoNotice'));
}
</script>

<template>
  <section class="mx-auto max-w-5xl space-y-5">
    <Card :title="$t('account.account')">
      <div class="grid gap-4 sm:grid-cols-2">
        <div class="space-y-1">
          <p class="text-muted-foreground block text-xs">
            {{ $t('account.nickname') }}
          </p>
          <p class="block text-sm font-medium">{{ nickname || '—' }}</p>
        </div>
        <div class="space-y-1">
          <p class="text-muted-foreground block text-xs">
            {{ $t('account.account') }}
          </p>
          <p class="block text-sm font-medium">{{ loginAccount }}</p>
        </div>
        <div class="space-y-1">
          <p class="text-muted-foreground block text-xs">
            {{ $t('account.roles') }}
          </p>
          <div class="flex flex-wrap items-center gap-1">
            <Tag
              v-for="role in roles"
              :key="role"
              size="small"
              theme="primary"
              variant="light"
            >
              {{ role }}
            </Tag>
            <span
              v-if="roles.length === 0"
              class="text-muted-foreground text-xs"
            >
              {{ $t('account.rolesEmpty') }}
            </span>
          </div>
        </div>
        <div class="space-y-1">
          <p class="text-muted-foreground block text-xs">
            {{ $t('account.loginAt') }}
          </p>
          <p class="block text-sm font-medium">{{ loginTime }}</p>
          <p class="text-muted-foreground block text-xs">
            {{ $t('account.loginAtHint') }}
          </p>
        </div>
      </div>
    </Card>

    <div class="grid gap-4 lg:grid-cols-2">
      <Card :title="$t('account.profile')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('account.profileHint') }}
        </p>
        <div class="mt-4 space-y-4">
          <div class="space-y-1">
            <label
              class="text-muted-foreground block text-xs font-medium"
              for="profile-nickname"
            >
              {{ $t('account.nickname') }}
            </label>
            <Input
              v-model="profileForm.nickname"
              v-td-input-id="'profile-nickname'"
              :placeholder="$t('account.nicknamePlaceholder')"
            />
          </div>
          <div class="space-y-1">
            <label
              class="text-muted-foreground block text-xs font-medium"
              for="profile-email"
            >
              {{ $t('account.email') }}
            </label>
            <Input
              v-model="profileForm.email"
              v-td-input-id="'profile-email'"
              :placeholder="$t('account.emailPlaceholder')"
            />
          </div>
          <div class="space-y-1">
            <label
              class="text-muted-foreground block text-xs font-medium"
              for="profile-description"
            >
              {{ $t('account.description') }}
            </label>
            <Textarea
              v-model="profileForm.description"
              v-td-input-id="'profile-description'"
              :autosize="{ minRows: 3, maxRows: 5 }"
              :placeholder="$t('account.descriptionPlaceholder')"
            />
          </div>
        </div>
        <div class="mt-4 flex justify-end">
          <Button theme="primary" @click="handleSaveProfile">
            {{ $t('account.saveProfile') }}
          </Button>
        </div>
      </Card>

      <Card :title="$t('account.password')">
        <p class="text-muted-foreground block text-xs leading-5">
          {{ $t('account.passwordHint') }}
        </p>
        <div class="mt-4 space-y-4">
          <div class="space-y-1">
            <label
              class="text-muted-foreground block text-xs font-medium"
              for="profile-old-password"
            >
              {{ $t('account.oldPassword') }}
            </label>
            <Input
              v-model="passwordForm.oldPassword"
              v-td-input-id="'profile-old-password'"
              :placeholder="$t('account.oldPasswordPlaceholder')"
              type="password"
            />
          </div>
          <div class="space-y-1">
            <label
              class="text-muted-foreground block text-xs font-medium"
              for="profile-new-password"
            >
              {{ $t('account.newPassword') }}
            </label>
            <Input
              v-model="passwordForm.newPassword"
              v-td-input-id="'profile-new-password'"
              :placeholder="$t('account.newPasswordPlaceholder')"
              type="password"
            />
          </div>
          <div class="space-y-1">
            <label
              class="text-muted-foreground block text-xs font-medium"
              for="profile-confirm-password"
            >
              {{ $t('account.confirmPassword') }}
            </label>
            <Input
              v-model="passwordForm.confirmPassword"
              v-td-input-id="'profile-confirm-password'"
              :placeholder="$t('account.confirmPasswordPlaceholder')"
              type="password"
            />
          </div>
        </div>
        <div class="mt-4 flex justify-end">
          <Button theme="primary" @click="handleChangePassword">
            {{ $t('account.savePassword') }}
          </Button>
        </div>
      </Card>
    </div>
  </section>
</template>
