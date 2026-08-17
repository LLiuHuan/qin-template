<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { AuthRequestError } from '@/api/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';

defineOptions({ name: 'LoginPage' });

const route = useRoute();
const router = useRouter();
const sessionStore = useSessionStore();
const form = reactive({ account: '', password: '', remember: true });
const submitting = ref(false);
const errorMessage = ref('');

/** 仅允许站内重定向，避免登录链接被利用跳转到外部站点。 */
function resolveRedirect(): string {
  const redirect = route.query.redirect;
  return typeof redirect === 'string' &&
    redirect.startsWith('/') &&
    !redirect.startsWith('//')
    ? redirect
    : '/dashboard/overview';
}

async function handleSubmit(): Promise<void> {
  if (!form.account.trim() || !form.password) {
    errorMessage.value = $t('auth.required');
    return;
  }

  submitting.value = true;
  errorMessage.value = '';
  try {
    await sessionStore.login({ ...form, account: form.account.trim() });
    await router.replace(resolveRedirect());
  } catch (error) {
    if (error instanceof AuthRequestError) {
      errorMessage.value = $t(`auth.error.${error.code}`, {
        status: error.status ?? '',
      });
    } else {
      errorMessage.value =
        error instanceof Error ? error.message : $t('auth.failed');
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="mb-6">
    <h1 id="login-title" class="text-2xl font-semibold tracking-tight">
      {{ $t('auth.login') }}
    </h1>
    <p class="text-muted-foreground mt-1.5 text-sm">
      {{ $t('auth.description') }}
    </p>
  </div>

  <form class="space-y-4" @submit.prevent="handleSubmit">
    <label class="block space-y-1.5">
      <span class="text-sm font-medium">{{ $t('auth.account') }}</span>
      <Input
        v-model="form.account"
        autocomplete="username"
        autofocus
        name="account"
        :placeholder="$t('auth.accountPlaceholder')"
      />
    </label>
    <label class="block space-y-1.5">
      <span class="text-sm font-medium">{{ $t('auth.password') }}</span>
      <Input
        v-model="form.password"
        autocomplete="current-password"
        name="password"
        :placeholder="$t('auth.passwordPlaceholder')"
        type="password"
      />
    </label>
    <label class="flex cursor-pointer items-center justify-between gap-4">
      <span class="text-sm font-medium">{{ $t('auth.remember') }}</span>
      <Switch v-model="form.remember" :aria-label="$t('auth.remember')" />
    </label>
    <p v-if="errorMessage" class="text-destructive text-sm" role="alert">
      {{ errorMessage }}
    </p>
    <Button class="w-full" :disabled="submitting" type="submit">
      {{ submitting ? $t('auth.loggingIn') : $t('auth.login') }}
    </Button>
  </form>
</template>
