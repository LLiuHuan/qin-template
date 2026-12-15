<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { Eye, EyeOff } from 'lucide';

import AuthAPI from '@/api/core/auth';
import { notify, QinIcon, QinMorphIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { $t } from '@/locales';
import { StaleSessionError, useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { resolveInternalRoute } from '@/utils/router/navigation';
import { resolveAuthError } from '../shared/auth-error';

defineOptions({ name: 'LoginPage' });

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
  // 登录请求进行中时直接忽略重复触发：按钮虽已禁用，但双击/连续回车仍可能在
  // 同一帧内再次提交；session store 的 attempt 机制会让先发请求作废（StaleSessionError），
  // 一次登录变两次请求，且后发请求会多消耗一个验证码挑战。
  if (submitting.value) return;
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
    // 被更新的登录请求取代（并发提交、会话被替换）属于预期作废：静默返回即可，
    // 既不能展示成登录失败，也不能刷新验证码多消耗一次一次性挑战。
    if (error instanceof StaleSessionError) return;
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
      <span class="group relative block">
        <QinIcon
          class="text-muted-foreground group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 z-10 size-[18px] -translate-y-1/2 transition-colors"
          icon="lucide:user-round"
        />
        <Input
          v-model="form.account"
          autocomplete="username"
          autofocus
          class="h-11 bg-transparent pr-3 pl-10 shadow-none"
          id="login-account"
          name="account"
          :placeholder="$t('auth.accountPlaceholder')"
        />
      </span>
    </div>

    <div>
      <label class="sr-only" for="login-password">
        {{ $t('auth.password') }}
      </label>
      <span class="group relative block">
        <QinIcon
          class="text-muted-foreground group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 z-10 size-[18px] -translate-y-1/2 transition-colors"
          icon="lucide:lock-keyhole"
        />
        <Input
          v-model="form.password"
          autocomplete="current-password"
          class="h-11 bg-transparent pr-11 pl-10 shadow-none"
          id="login-password"
          name="password"
          :placeholder="$t('auth.passwordPlaceholder')"
          :type="passwordVisible ? 'text' : 'password'"
        />
        <button
          :aria-label="
            passwordVisible ? $t('auth.hidePassword') : $t('auth.showPassword')
          "
          class="text-muted-foreground hover:text-foreground absolute top-1/2 right-1.5 z-10 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg transition-colors"
          type="button"
          @click="passwordVisible = !passwordVisible"
        >
          <QinMorphIcon class="size-4" :icon="passwordVisible ? EyeOff : Eye" />
        </button>
      </span>
    </div>

    <div v-if="captchaVisible">
      <label class="sr-only" for="login-captcha">
        {{ $t('auth.captcha') }}
      </label>
      <span class="group relative block">
        <QinIcon
          class="text-muted-foreground group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 z-10 size-[18px] -translate-y-1/2 transition-colors"
          icon="lucide:shield-check"
        />
        <Input
          v-model="captchaChallenge.code"
          autocomplete="off"
          class="h-11 bg-transparent pr-32 pl-10 shadow-none"
          id="login-captcha"
          maxlength="8"
          name="captcha"
          :placeholder="$t('auth.captchaPlaceholder')"
        />
        <button
          :aria-label="$t('auth.captchaRefresh')"
          class="border-border/70 bg-muted/40 absolute top-1/2 right-1.5 z-10 h-8 w-28 -translate-y-1/2 cursor-pointer overflow-hidden rounded-lg border transition-opacity hover:opacity-80"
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
      </span>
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

    <div
      class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-0.5 pb-1.5"
    >
      <label class="flex cursor-pointer items-center gap-2.5">
        <Checkbox v-model="form.remember" :aria-label="$t('auth.remember')" />
        <span class="text-muted-foreground text-sm">
          {{ $t('auth.remember') }}
        </span>
      </label>
      <RouterLink
        class="text-primary hover:text-primary-hover text-sm transition-colors"
        :to="{ name: 'ForgotPassword' }"
      >
        {{ $t('auth.forgotPassword') }}
      </RouterLink>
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
      class="h-11 w-full text-[15px] shadow-[0_8px_20px_color-mix(in_srgb,var(--primary)_16%,transparent)]"
      :disabled="submitting"
      type="submit"
    >
      <QinIcon
        v-if="submitting"
        class="size-4 animate-spin"
        icon="lucide:loader-circle"
      />
      <span>{{ submitting ? $t('auth.loggingIn') : $t('auth.login') }}</span>
      <QinIcon v-if="!submitting" class="size-4" icon="lucide:arrow-right" />
    </Button>
  </form>

  <div
    class="mt-4 grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 min-[380px]:gap-3"
  >
    <Button
      class="h-10 shadow-none"
      type="button"
      variant="outline"
      @click="handleSocialLogin('mobile')"
    >
      <QinIcon class="size-4" icon="lucide:smartphone" />
      {{ $t('auth.mobileLogin') }}
    </Button>
    <Button
      class="h-10 shadow-none"
      type="button"
      variant="outline"
      @click="handleSocialLogin('qrcode')"
    >
      <QinIcon class="size-4" icon="lucide:scan-line" />
      {{ $t('auth.qrcodeLogin') }}
    </Button>
  </div>

  <div class="mt-6 mb-4 flex items-center gap-4">
    <span class="bg-border h-px flex-1" />
    <span class="text-muted-foreground text-xs">{{
      $t('auth.otherLogin')
    }}</span>
    <span class="bg-border h-px flex-1" />
  </div>

  <TooltipProvider :delay-duration="250">
    <div class="flex justify-center gap-3">
      <Tooltip v-for="provider in socialProviders" :key="provider.key">
        <TooltipTrigger as-child>
          <Button
            :aria-label="$t(provider.label)"
            class="border-border/80 bg-background hover:bg-muted size-10 rounded-full border shadow-sm"
            size="icon"
            type="button"
            variant="ghost"
            @click="handleSocialLogin(provider.key)"
          >
            <QinIcon
              class="size-5.25"
              :icon="provider.icon"
              :style="provider.color ? { color: provider.color } : undefined"
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">{{ $t(provider.label) }}</TooltipContent>
      </Tooltip>
    </div>
  </TooltipProvider>

  <p class="text-muted-foreground mt-5 text-center text-sm">
    {{ $t('auth.noAccount') }}
    <RouterLink
      class="text-primary hover:text-primary-hover ml-1 font-medium transition-colors"
      :to="{ name: 'Register' }"
    >
      {{ $t('auth.createAccount') }}
    </RouterLink>
  </p>
</template>
