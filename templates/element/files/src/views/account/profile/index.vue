<!--
  个人中心

  element-plus 版静态示例：账号信息直接取自当前会话，表单只改本地 state，
  保存与修改密码都只弹一条提示，不请求任何后端接口。
-->
<script setup lang="ts">
import {
  ElAlert,
  ElAvatar,
  ElButton,
  ElCard,
  ElCol,
  ElDescriptions,
  ElDescriptionsItem,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElRow,
  ElTag,
} from 'element-plus';
import { computed, reactive } from 'vue';

import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'AccountProfilePage' });

const sessionStore = useSessionStore();

const roles = computed(() => sessionStore.user?.roles ?? []);
const avatarText = computed(() => (sessionStore.user?.name ?? '?').slice(0, 1));

/** 表单初值来自会话里的用户摘要，之后只在本地改动。 */
const profileForm = reactive({
  avatar: sessionStore.user?.avatar ?? '',
  description: sessionStore.user?.description ?? '',
  email: sessionStore.user?.email ?? '',
  name: sessionStore.user?.name ?? '',
});

const passwordForm = reactive({
  confirm: '',
  newPassword: '',
  oldPassword: '',
});

/** 密码按字节计长，与后端 `len([]byte(...))` 的校验口径保持一致。 */
function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

const passwordIssues = computed(() => {
  if (!passwordForm.oldPassword) return 'old';
  if (
    byteLength(passwordForm.newPassword) < 6 ||
    byteLength(passwordForm.newPassword) > 72
  ) {
    return 'length';
  }
  if (passwordForm.newPassword === passwordForm.oldPassword) return 'same';
  if (passwordForm.confirm !== passwordForm.newPassword) return 'mismatch';
  return '';
});

const passwordIssueText = computed(() => {
  if (passwordIssues.value === 'old') return $t('account.issueOld');
  if (passwordIssues.value === 'length') return $t('account.issueLength');
  if (passwordIssues.value === 'same') return $t('account.issueSame');
  return $t('account.issueMismatch');
});

const canSavePassword = computed(() => passwordIssues.value === '');

function saveProfile(): void {
  ElMessage.success($t('account.demoSaved'));
}

function savePassword(): void {
  if (!canSavePassword.value) return;
  ElMessage.success($t('account.demoSaved'));
  passwordForm.oldPassword = '';
  passwordForm.newPassword = '';
  passwordForm.confirm = '';
}
</script>

<template>
  <div class="space-y-4">
    <ElCard shadow="never">
      <div class="flex flex-wrap items-center gap-4">
        <ElAvatar :size="64" :src="sessionStore.user?.avatar">
          {{ avatarText }}
        </ElAvatar>
        <div class="space-y-1">
          <h1 class="text-lg font-semibold tracking-tight">
            {{ sessionStore.user?.name ?? '' }}
          </h1>
          <div class="flex flex-wrap items-center gap-1">
            <ElTag
              v-for="role in roles"
              :key="role"
              disable-transitions
              size="small"
              type="primary"
            >
              {{ role }}
            </ElTag>
            <span v-if="!roles.length" class="text-muted-foreground text-xs">
              {{ $t('account.noRole') }}
            </span>
          </div>
        </div>
      </div>

      <ElDescriptions class="mt-5" :column="2" border>
        <ElDescriptionsItem :label="$t('account.account')">
          {{ sessionStore.user?.name ?? '—' }}
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="$t('account.email')">
          {{ sessionStore.user?.email || '—' }}
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="$t('account.homePath')">
          {{ sessionStore.user?.homePath || '—' }}
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="$t('account.description')">
          {{ sessionStore.user?.description || '—' }}
        </ElDescriptionsItem>
      </ElDescriptions>
    </ElCard>

    <ElCard shadow="never">
      <template #header>
        <h2 class="text-base font-semibold">{{ $t('account.profile') }}</h2>
      </template>

      <ElAlert
        :closable="false"
        :title="$t('account.profileHint')"
        type="info"
      />

      <ElForm class="mt-4" label-position="top" :model="profileForm">
        <ElRow :gutter="16">
          <ElCol :sm="12" :xs="24">
            <ElFormItem for="profile-account" :label="$t('account.account')">
              <ElInput
                id="profile-account"
                :model-value="sessionStore.user?.name ?? ''"
                disabled
              />
            </ElFormItem>
          </ElCol>

          <ElCol :sm="12" :xs="24">
            <ElFormItem for="profile-name" :label="$t('account.name')">
              <ElInput
                id="profile-name"
                v-model="profileForm.name"
                :maxlength="128"
              />
            </ElFormItem>
          </ElCol>

          <ElCol :sm="12" :xs="24">
            <ElFormItem for="profile-email" :label="$t('account.email')">
              <ElInput
                id="profile-email"
                v-model="profileForm.email"
                :maxlength="128"
              />
            </ElFormItem>
          </ElCol>

          <ElCol :sm="12" :xs="24">
            <ElFormItem for="profile-avatar" :label="$t('account.avatar')">
              <ElInput
                id="profile-avatar"
                v-model="profileForm.avatar"
                :maxlength="500"
              />
            </ElFormItem>
          </ElCol>

          <ElCol :span="24">
            <ElFormItem
              for="profile-description"
              :label="$t('account.description')"
            >
              <ElInput
                id="profile-description"
                v-model="profileForm.description"
                :maxlength="500"
                :rows="3"
                type="textarea"
              />
            </ElFormItem>
          </ElCol>
        </ElRow>
      </ElForm>

      <div class="flex flex-wrap items-center gap-3">
        <ElButton type="primary" @click="saveProfile">
          {{ $t('account.saveProfile') }}
        </ElButton>
        <span class="text-muted-foreground text-xs">
          {{ $t('account.demoHint') }}
        </span>
      </div>
    </ElCard>

    <ElCard shadow="never">
      <template #header>
        <h2 class="text-base font-semibold">{{ $t('account.password') }}</h2>
      </template>

      <p class="text-muted-foreground text-xs leading-5">
        {{ $t('account.passwordHint') }}
      </p>

      <ElForm
        class="mt-4"
        label-position="top"
        :model="passwordForm"
        @submit.prevent="savePassword"
      >
        <ElRow :gutter="16">
          <ElCol :sm="8" :xs="24">
            <ElFormItem
              for="profile-old-password"
              :label="$t('account.oldPassword')"
            >
              <ElInput
                id="profile-old-password"
                v-model="passwordForm.oldPassword"
                type="password"
              />
            </ElFormItem>
          </ElCol>

          <ElCol :sm="8" :xs="24">
            <ElFormItem
              for="profile-new-password"
              :label="$t('account.newPassword')"
            >
              <ElInput
                id="profile-new-password"
                v-model="passwordForm.newPassword"
                type="password"
              />
            </ElFormItem>
          </ElCol>

          <ElCol :sm="8" :xs="24">
            <ElFormItem
              for="profile-confirm-password"
              :label="$t('account.confirmPassword')"
            >
              <ElInput
                id="profile-confirm-password"
                v-model="passwordForm.confirm"
                type="password"
              />
            </ElFormItem>
          </ElCol>
        </ElRow>
      </ElForm>

      <p v-if="passwordIssues" class="text-destructive mt-3 text-xs">
        {{ passwordIssueText }}
      </p>

      <div class="mt-4">
        <ElButton
          :disabled="!canSavePassword"
          type="primary"
          @click="savePassword"
        >
          {{ $t('account.savePassword') }}
        </ElButton>
      </div>
    </ElCard>
  </div>
</template>
