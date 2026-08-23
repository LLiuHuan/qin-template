<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';

import { QinIcon } from '@/components/core/base';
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
import { useSessionStore } from '@/store/modules/session';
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

async function handleSubmit(): Promise<void> {
  if (!form.account.trim() || !form.password) {
    errorMessage.value = $t('auth.required');
    return;
  }

  errorMessage.value = '';
  try {
    const user = await sessionStore.login({
      ...form,
      account: form.account.trim(),
    });
    await router.replace(resolveRedirect(user.homePath));
  } catch (error) {
    errorMessage.value = resolveAuthError(error);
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
          <QinIcon
            class="size-4"
            :icon="passwordVisible ? 'lucide:eye-off' : 'lucide:eye'"
          />
        </button>
      </span>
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
