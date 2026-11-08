<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import UserAPI, { UserGender } from '@/api/core/user';
import { notify, QinIcon } from '@/components/core/base';
import { DataPanel, StatusBadge } from '@/components/core/data-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'AccountProfilePage' });

const sessionStore = useSessionStore();

const loading = ref(false);
const savingProfile = ref(false);
const savingPassword = ref(false);

const profile = reactive({
  address: '',
  avatar: '',
  gender: String(UserGender.Unknown),
  nickName: '',
});
const password = reactive({ confirm: '', newPassword: '', oldPassword: '' });

const genderOptions = [
  { labelKey: 'systemUser.genderUnknown', value: String(UserGender.Unknown) },
  { labelKey: 'systemUser.genderMale', value: String(UserGender.Male) },
  { labelKey: 'systemUser.genderFemale', value: String(UserGender.Female) },
] as const;

/** 账号与展示名来自会话；本人资料接口不返回账号，也不允许修改账号。 */
const account = computed(() => sessionStore.user?.name ?? '');
const homePath = computed(() => sessionStore.user?.homePath ?? '');

/** 密码按字节计长，与后端 `len([]byte(...))` 的校验口径保持一致。 */
function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

const canSaveProfile = computed(() => !savingProfile.value);

const passwordIssues = computed(() => {
  if (!password.oldPassword) return 'old';
  if (
    byteLength(password.newPassword) < 6 ||
    byteLength(password.newPassword) > 72
  ) {
    return 'length';
  }
  if (password.newPassword === password.oldPassword) return 'same';
  if (password.confirm !== password.newPassword) return 'mismatch';
  return '';
});

const canSavePassword = computed(
  () => !savingPassword.value && passwordIssues.value === '',
);

async function loadProfile(): Promise<void> {
  loading.value = true;
  try {
    // 本人资料没有单独读接口，直接使用会话中的用户摘要。
    const user = await UserAPI.getUserInfoApi();
    profile.nickName = user.name ?? '';
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    loading.value = false;
  }
}

async function saveProfile(): Promise<void> {
  if (!canSaveProfile.value) return;
  savingProfile.value = true;
  try {
    await UserAPI.updateProfileApi({
      address: profile.address.trim(),
      avatar: profile.avatar.trim(),
      gender: Number(profile.gender),
      nickName: profile.nickName.trim(),
    });
    notify($t('account.profileSaved'));
    // 昵称会进入会话摘要，保存后重新拉取以刷新头部展示。
    await sessionStore.refreshSession();
  } catch {
    // 请求拦截器已经统一提示错误，保留输入让用户修正后重试。
  } finally {
    savingProfile.value = false;
  }
}

async function savePassword(): Promise<void> {
  if (!canSavePassword.value) return;
  savingPassword.value = true;
  try {
    await UserAPI.updatePasswordApi({
      newPassword: password.newPassword,
      oldPassword: password.oldPassword,
    });
    notify($t('account.passwordSaved'));
    password.oldPassword = '';
    password.newPassword = '';
    password.confirm = '';
  } catch {
    // 旧密码错误等业务失败由拦截器提示，保留输入让用户修正后重试。
  } finally {
    savingPassword.value = false;
  }
}

onMounted(loadProfile);
</script>

<template>
  <div class="space-y-4">
    <DataPanel
      :description="$t('account.profileHint')"
      :title="$t('account.profile')"
    >
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{ $t('account.account') }}</span>
          <Input class="h-9" :model-value="account" disabled />
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemUser.nickName')
          }}</span>
          <Input v-model="profile.nickName" class="h-9" maxlength="128" />
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemUser.gender')
          }}</span>
          <Select v-model="profile.gender">
            <SelectTrigger class="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="option in genderOptions"
                :key="option.value"
                :value="option.value"
              >
                {{ $t(option.labelKey) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{ $t('account.avatar') }}</span>
          <Input v-model="profile.avatar" class="h-9" maxlength="500" />
        </label>

        <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
          <span class="text-muted-foreground">{{
            $t('systemUser.address')
          }}</span>
          <Input v-model="profile.address" class="h-9" maxlength="500" />
        </label>
      </div>

      <div class="mt-4 flex items-center gap-3">
        <Button :disabled="!canSaveProfile" type="button" @click="saveProfile">
          {{ $t('account.saveProfile') }}
        </Button>
        <StatusBadge v-if="homePath" tone="muted">
          {{ $t('account.homePath', { path: homePath }) }}
        </StatusBadge>
        <span v-if="loading" class="text-muted-foreground text-xs">
          {{ $t('common.loading') }}
        </span>
      </div>
    </DataPanel>

    <DataPanel
      :description="$t('account.passwordHint')"
      :title="$t('account.password')"
    >
      <form
        class="grid grid-cols-1 gap-4 sm:grid-cols-3"
        @submit.prevent="savePassword"
      >
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('account.oldPassword')
          }}</span>
          <Input v-model="password.oldPassword" class="h-9" type="password" />
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('account.newPassword')
          }}</span>
          <Input v-model="password.newPassword" class="h-9" type="password" />
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemUser.confirmPassword')
          }}</span>
          <Input v-model="password.confirm" class="h-9" type="password" />
        </label>
      </form>

      <p v-if="passwordIssues" class="text-destructive mt-3 text-xs">
        {{
          passwordIssues === 'old'
            ? $t('account.issueOld')
            : passwordIssues === 'length'
              ? $t('account.issueLength')
              : passwordIssues === 'same'
                ? $t('account.issueSame')
                : $t('account.issueMismatch')
        }}
      </p>

      <div class="mt-4">
        <Button
          :disabled="!canSavePassword"
          type="button"
          @click="savePassword"
        >
          <QinIcon class="size-4" icon="lucide:key-round" />
          {{ $t('account.savePassword') }}
        </Button>
      </div>
    </DataPanel>
  </div>
</template>
