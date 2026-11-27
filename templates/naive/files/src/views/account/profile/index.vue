<script setup lang="ts">
import {
  NButton,
  NCard,
  NInput,
  NMessageProvider,
  NTag,
  NText,
} from 'naive-ui';
import { computed, reactive } from 'vue';

import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';

import MessageHost from './MessageHost.vue';

defineOptions({ name: 'AccountProfilePage' });

type ShowMessage = (text: string) => void;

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
  const timePart = `${padNumber(date.getHours())}:${padNumber(
    date.getMinutes(),
  )}`;

  return `${datePart} ${timePart}`;
}

function handleSaveProfile(show: ShowMessage): void {
  show($t('account.demoNotice'));
}

function handleChangePassword(show: ShowMessage): void {
  passwordForm.oldPassword = '';
  passwordForm.newPassword = '';
  passwordForm.confirmPassword = '';
  show($t('account.demoNotice'));
}
</script>

<template>
  <NMessageProvider>
    <MessageHost v-slot="{ show }">
      <section class="mx-auto max-w-5xl space-y-5">
        <NCard :title="$t('account.account')">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-1">
              <NText class="block text-xs" depth="3">
                {{ $t('account.nickname') }}
              </NText>
              <NText class="block text-sm font-medium">
                {{ nickname || '—' }}
              </NText>
            </div>
            <div class="space-y-1">
              <NText class="block text-xs" depth="3">
                {{ $t('account.account') }}
              </NText>
              <NText class="block text-sm font-medium">
                {{ loginAccount }}
              </NText>
            </div>
            <div class="space-y-1">
              <NText class="block text-xs" depth="3">
                {{ $t('account.roles') }}
              </NText>
              <div class="flex flex-wrap items-center gap-1">
                <NTag
                  v-for="role in roles"
                  :key="role"
                  type="primary"
                  size="small"
                  :bordered="false"
                >
                  {{ role }}
                </NTag>
                <NText v-if="roles.length === 0" class="text-xs" depth="3">
                  {{ $t('account.rolesEmpty') }}
                </NText>
              </div>
            </div>
            <div class="space-y-1">
              <NText class="block text-xs" depth="3">
                {{ $t('account.loginAt') }}
              </NText>
              <NText class="block text-sm font-medium">{{ loginTime }}</NText>
              <NText class="block text-xs" depth="3">
                {{ $t('account.loginAtHint') }}
              </NText>
            </div>
          </div>
        </NCard>

        <div class="grid gap-4 lg:grid-cols-2">
          <NCard :title="$t('account.profile')">
            <NText class="block text-xs leading-5" depth="3">
              {{ $t('account.profileHint') }}
            </NText>
            <div class="mt-4 space-y-4">
              <div class="space-y-1">
                <NText class="block text-xs font-medium">
                  {{ $t('account.nickname') }}
                </NText>
                <NInput
                  v-model:value="profileForm.nickname"
                  :placeholder="$t('account.nicknamePlaceholder')"
                />
              </div>
              <div class="space-y-1">
                <NText class="block text-xs font-medium">
                  {{ $t('account.email') }}
                </NText>
                <NInput
                  v-model:value="profileForm.email"
                  :placeholder="$t('account.emailPlaceholder')"
                />
              </div>
              <div class="space-y-1">
                <NText class="block text-xs font-medium">
                  {{ $t('account.description') }}
                </NText>
                <NInput
                  v-model:value="profileForm.description"
                  type="textarea"
                  :rows="3"
                  :placeholder="$t('account.descriptionPlaceholder')"
                />
              </div>
            </div>
            <div class="mt-4 flex justify-end">
              <NButton type="primary" @click="handleSaveProfile(show)">
                {{ $t('account.saveProfile') }}
              </NButton>
            </div>
          </NCard>

          <NCard :title="$t('account.password')">
            <NText class="block text-xs leading-5" depth="3">
              {{ $t('account.passwordHint') }}
            </NText>
            <div class="mt-4 space-y-4">
              <div class="space-y-1">
                <NText class="block text-xs font-medium">
                  {{ $t('account.oldPassword') }}
                </NText>
                <NInput
                  v-model:value="passwordForm.oldPassword"
                  type="password"
                  show-password-on="click"
                  :placeholder="$t('account.oldPasswordPlaceholder')"
                />
              </div>
              <div class="space-y-1">
                <NText class="block text-xs font-medium">
                  {{ $t('account.newPassword') }}
                </NText>
                <NInput
                  v-model:value="passwordForm.newPassword"
                  type="password"
                  show-password-on="click"
                  :placeholder="$t('account.newPasswordPlaceholder')"
                />
              </div>
              <div class="space-y-1">
                <NText class="block text-xs font-medium">
                  {{ $t('account.confirmPassword') }}
                </NText>
                <NInput
                  v-model:value="passwordForm.confirmPassword"
                  type="password"
                  show-password-on="click"
                  :placeholder="$t('account.confirmPasswordPlaceholder')"
                />
              </div>
            </div>
            <div class="mt-4 flex justify-end">
              <NButton type="primary" @click="handleChangePassword(show)">
                {{ $t('account.savePassword') }}
              </NButton>
            </div>
          </NCard>
        </div>
      </section>
    </MessageHost>
  </NMessageProvider>
</template>
