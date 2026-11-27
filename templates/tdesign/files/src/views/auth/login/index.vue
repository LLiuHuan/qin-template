<!--
  登录（tdesign-vue-next 版）

  控件全部来自 tdesign-vue-next：Input / Button / Checkbox / Divider / Tooltip，
  布局与间距用 Tailwind utility 与设计 token，外观交给 TDesign 自身，
  不覆盖其内部类名。验证码图片、密码显隐按钮沿用 naive 版的自绘结构，
  保证 aria-label 与 QinMorphIcon 的无障碍契约不变。

  与 naive 版的差异（e2e 契约需要真实 input 上的 id）：
  t-input 不把 $attrs 透传给内部 <input>，TdInputProps 也没有 id / inputProps，
  因此 `#login-account` / `#login-password` / `#login-captcha` 由局部指令
  v-td-input-id 在挂载后写到内部 input 上，label 的 for 才能关联到真实控件。
-->
<script setup lang="ts">
import type { DirectiveBinding } from 'vue';

import { Eye, EyeOff } from 'lucide';
import { Button, Checkbox, Divider, Input, Tooltip } from 'tdesign-vue-next';
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import AuthAPI from '@/api/core/auth';
import { notify, QinIcon, QinMorphIcon } from '@/components/core/base';
import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { resolveInternalRoute } from '@/utils/router/navigation';
import { resolveAuthError } from '../shared/auth-error';

defineOptions({ name: 'LoginPage' });

const vTdInputId = {
  mounted(el: HTMLElement, binding: DirectiveBinding<string>): void {
    const input = el.querySelector('input');
    if (input) input.setAttribute('id', binding.value);
  },
};

const route = useRoute();
const router = useRouter();
const sessionStore = useSessionStore();
const { preferences } = useSettingStore();
const initialAccount =
  typeof route.query.account === 'string' ? route.query.account : '';
const form = reactive({
  account: initialAccount,
  password: '',
  remember: true,
});
const submitting = computed(() => sessionStore.loginLoading);
const errorMessage = ref('');
const passwordVisible = ref(false);
const captchaVisible = ref(false);
const captchaError = ref(false);
const captchaLoading = ref(false);
const captchaImage = ref('');
const captchaChallenge = reactive({ cid: '', code: '' });
const socialProviders = [
  {
    color: '#07c160',
    icon: 'ri:wechat-fill',
    key: 'wechat',
    label: 'auth.socialWechat',
  },
  {
    color: '#12b7f5',
    icon: 'ri:qq-fill',
    key: 'qq',
    label: 'auth.socialQq',
  },
  {
    color: 'var(--foreground)',
    icon: 'ri:github-fill',
    key: 'github',
    label: 'auth.socialGithub',
  },
  {
    color: undefined,
    icon: 'logos:google-icon',
    key: 'google',
    label: 'auth.socialGoogle',
  },
] as const;

function resolveRedirect(fallback = preferences.app.defaultHomePath): string {
  return resolveInternalRoute(route.query.redirect, fallback);
}

/**
 * 验证码挑战是一次性的：取图失败时保持输入项隐藏，避免把空挑战提交给后端。
 * A captcha challenge is single-use: keep the input hidden when fetching fails so an empty challenge is never submitted.
 */
async function refreshCaptcha(): Promise<void> {
  captchaLoading.value = true;
  try {
    const result = await AuthAPI.getCaptchaApi();
    captchaError.value = false;
    captchaVisible.value = result.enabled;
    captchaImage.value = result.base64 ?? '';
    captchaChallenge.cid = result.cid ?? '';
    captchaChallenge.code = '';
  } catch {
    // 取图失败不能静默隐藏：服务端启用验证码时，用户会看到「验证码错误」却找不到输入框。
    // A failed fetch must not hide silently: with the captcha enabled server-side the user would get a captcha error with no input to fill.
    captchaError.value = true;
    captchaVisible.value = false;
    captchaImage.value = '';
    captchaChallenge.cid = '';
    captchaChallenge.code = '';
  } finally {
    captchaLoading.value = false;
  }
}

onMounted(refreshCaptcha);

async function handleSubmit(): Promise<void> {
  if (!form.account.trim() || !form.password) {
    errorMessage.value = $t('auth.required');
    return;
  }
  if (captchaError.value) {
    errorMessage.value = $t('auth.captchaUnavailable');
    return;
  }
  if (captchaVisible.value && !captchaChallenge.code.trim()) {
    errorMessage.value = $t('auth.captchaRequired');
    return;
  }

  errorMessage.value = '';
  try {
    const user = await sessionStore.login({
      ...form,
      account: form.account.trim(),
      ...(captchaVisible.value
        ? {
            captcha: {
              cid: captchaChallenge.cid,
              code: captchaChallenge.code.trim(),
            },
          }
        : {}),
    });
    await router.replace(resolveRedirect(user.homePath));
    notify($t('user.loginSuccessDescription', { name: user.name }), {
      id: 'login-success',
      position: 'top-right',
    });
  } catch (error) {
    errorMessage.value = resolveAuthError(error);
    // 后端每次校验都会消费挑战，因此失败后必须立即换一张才能再次提交。
    // The backend consumes the challenge on every verification attempt, so a failed sign-in needs a fresh one.
    if (captchaVisible.value) await refreshCaptcha();
  }
}

/** 第三方认证统一交给后端 OAuth 入口，业务项目可在网关层替换对应 provider。 */
function handleSocialLogin(provider: string): void {
  const redirect = encodeURIComponent(resolveRedirect());
  globalThis.location.assign(
    `/api/auth/oauth/${provider}?redirect=${redirect}`,
  );
}
</script>

<template>
  <div class="mb-8">
    <h1 id="login-title" class="text-[30px] leading-tight font-semibold">
      {{ $t('auth.welcome') }}
    </h1>
    <p class="text-muted-foreground mt-2.5 text-sm leading-6">
      {{ $t('auth.description') }}
    </p>
  </div>

  <form autocomplete="on" class="space-y-4.5" @submit.prevent="handleSubmit">
    <div>
      <label class="sr-only" for="login-account">
        {{ $t('auth.account') }}
      </label>
      <Input
        v-model="form.account"
        v-td-input-id="'login-account'"
        autocomplete="username"
        autofocus
        name="account"
        :placeholder="$t('auth.accountPlaceholder')"
        size="large"
      >
        <template #prefixIcon>
          <QinIcon class="size-[18px]" icon="lucide:user-round" />
        </template>
      </Input>
    </div>

    <div>
      <label class="sr-only" for="login-password">
        {{ $t('auth.password') }}
      </label>
      <Input
        v-model="form.password"
        v-td-input-id="'login-password'"
        autocomplete="current-password"
        name="password"
        :placeholder="$t('auth.passwordPlaceholder')"
        size="large"
        :type="passwordVisible ? 'text' : 'password'"
      >
        <template #prefixIcon>
          <QinIcon class="size-[18px]" icon="lucide:lock-keyhole" />
        </template>
        <template #suffix>
          <button
            :aria-label="
              passwordVisible
                ? $t('auth.hidePassword')
                : $t('auth.showPassword')
            "
            class="grid cursor-pointer place-items-center"
            type="button"
            @click="passwordVisible = !passwordVisible"
          >
            <QinMorphIcon
              class="size-4"
              :icon="passwordVisible ? EyeOff : Eye"
            />
          </button>
        </template>
      </Input>
    </div>

    <div v-if="captchaVisible">
      <label class="sr-only" for="login-captcha">
        {{ $t('auth.captcha') }}
      </label>
      <Input
        v-model="captchaChallenge.code"
        v-td-input-id="'login-captcha'"
        autocomplete="off"
        :maxlength="8"
        name="captcha"
        :placeholder="$t('auth.captchaPlaceholder')"
        size="large"
      >
        <template #prefixIcon>
          <QinIcon class="size-[18px]" icon="lucide:shield-check" />
        </template>
        <template #suffix>
          <button
            :aria-label="$t('auth.captchaRefresh')"
            class="bg-muted/40 border-border/70 h-8 w-28 cursor-pointer overflow-hidden rounded-lg border transition-opacity hover:opacity-80"
            :disabled="captchaLoading"
            type="button"
            @click="refreshCaptcha"
          >
            <img
              v-if="captchaImage"
              alt=""
              class="size-full object-cover"
              :src="captchaImage"
            />
            <QinIcon
              v-else
              class="text-muted-foreground mx-auto size-4 animate-spin"
              icon="lucide:loader-circle"
            />
          </button>
        </template>
      </Input>
    </div>

    <div
      v-if="captchaError"
      class="flex items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400"
      role="alert"
    >
      <span>{{ $t('auth.captchaUnavailable') }}</span>
      <button
        class="shrink-0 cursor-pointer underline underline-offset-2 disabled:opacity-60"
        :disabled="captchaLoading"
        type="button"
        @click="refreshCaptcha"
      >
        {{ $t('auth.captchaRetry') }}
      </button>
    </div>

    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 pt-0.5 pb-1.5">
      <Checkbox v-model:checked="form.remember">
        <span class="text-muted-foreground text-sm">
          {{ $t('auth.remember') }}
        </span>
      </Checkbox>
    </div>

    <p
      v-if="errorMessage"
      class="bg-destructive/8 text-destructive flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm"
      role="alert"
    >
      <QinIcon class="mt-0.5 size-4 shrink-0" icon="lucide:circle-alert" />
      <span>{{ errorMessage }}</span>
    </p>

    <Button
      block
      :disabled="submitting"
      :loading="submitting"
      size="large"
      theme="primary"
      type="submit"
    >
      <template #icon>
        <QinIcon v-if="!submitting" class="size-4" icon="lucide:arrow-right" />
      </template>
      <span>{{ submitting ? $t('auth.loggingIn') : $t('auth.login') }}</span>
    </Button>
  </form>

  <div
    class="mt-4 grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 min-[380px]:gap-3"
  >
    <Button block size="large" @click="handleSocialLogin('mobile')">
      <template #icon>
        <QinIcon class="size-4" icon="lucide:smartphone" />
      </template>
      {{ $t('auth.mobileLogin') }}
    </Button>
    <Button block size="large" @click="handleSocialLogin('qrcode')">
      <template #icon>
        <QinIcon class="size-4" icon="lucide:scan-line" />
      </template>
      {{ $t('auth.qrcodeLogin') }}
    </Button>
  </div>

  <Divider class="mt-6 mb-4">{{ $t('auth.otherLogin') }}</Divider>

  <div class="flex justify-center gap-3">
    <Tooltip
      v-for="provider in socialProviders"
      :key="provider.key"
      :content="$t(provider.label)"
      placement="top"
    >
      <Button
        :aria-label="$t(provider.label)"
        shape="circle"
        variant="text"
        @click="handleSocialLogin(provider.key)"
      >
        <template #icon>
          <QinIcon
            class="size-5.25"
            :icon="provider.icon"
            :style="provider.color ? { color: provider.color } : undefined"
          />
        </template>
      </Button>
    </Tooltip>
  </div>
</template>
