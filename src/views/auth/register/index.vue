<script setup lang="ts">
import { reactive, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import { registerAccount } from '@/api/core/auth';
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { $t } from '@/locales';
import { resolveAuthError } from '../shared/auth-error';

defineOptions({ name: 'RegisterPage' });

const router = useRouter();
const form = reactive({ account: '', password: '', confirmPassword: '' });
const submitting = ref(false);
const errorMessage = ref('');

async function handleSubmit(): Promise<void> {
  if (!form.account.trim() || !form.password || !form.confirmPassword) {
    errorMessage.value = $t('auth.registerRequired');
    return;
  }
  if (form.password !== form.confirmPassword) {
    errorMessage.value = $t('auth.passwordMismatch');
    return;
  }
  submitting.value = true;
  errorMessage.value = '';
  try {
    await registerAccount({
      account: form.account.trim(),
      password: form.password,
    });
    await router.replace({
      name: 'Login',
      query: { account: form.account.trim() },
    });
  } catch (error) {
    errorMessage.value = resolveAuthError(error);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="mb-7">
    <p class="text-primary mb-2 text-sm font-medium">
      {{ $t('auth.joinUs') }}
    </p>
    <h1 class="text-3xl font-semibold tracking-tight">
      {{ $t('auth.registerTitle') }}
    </h1>
    <p class="text-muted-foreground mt-2 text-sm leading-6">
      {{ $t('auth.registerDescription') }}
    </p>
  </div>

  <form autocomplete="on" class="space-y-4" @submit.prevent="handleSubmit">
    <div class="space-y-2">
      <label class="block text-sm font-medium" for="register-account">{{
        $t('auth.account')
      }}</label>
      <Input
        id="register-account"
        v-model="form.account"
        autocomplete="username"
        autofocus
        class="h-11 rounded-xl shadow-none"
        name="account"
        :placeholder="$t('auth.accountPlaceholder')"
      />
    </div>
    <div class="space-y-2">
      <label class="block text-sm font-medium" for="register-password">{{
        $t('auth.password')
      }}</label>
      <Input
        id="register-password"
        v-model="form.password"
        autocomplete="new-password"
        class="h-11 rounded-xl shadow-none"
        name="password"
        :placeholder="$t('auth.passwordPlaceholder')"
        type="password"
      />
    </div>
    <div class="space-y-2">
      <label
        class="block text-sm font-medium"
        for="register-confirm-password"
        >{{ $t('auth.confirmPassword') }}</label
      >
      <Input
        id="register-confirm-password"
        v-model="form.confirmPassword"
        autocomplete="new-password"
        class="h-11 rounded-xl shadow-none"
        name="confirm-password"
        :placeholder="$t('auth.confirmPasswordPlaceholder')"
        type="password"
      />
    </div>
    <p v-if="errorMessage" class="text-destructive text-sm" role="alert">
      {{ errorMessage }}
    </p>
    <Button class="h-11 w-full rounded-xl" :disabled="submitting" type="submit">
      <QinIcon
        v-if="submitting"
        class="size-4 animate-spin"
        icon="lucide:loader-circle"
      />
      {{ submitting ? $t('auth.creating') : $t('auth.createAccount') }}
    </Button>
  </form>

  <p class="text-muted-foreground mt-6 text-center text-sm">
    {{ $t('auth.hasAccount') }}
    <RouterLink
      class="text-primary hover:text-primary-hover ml-1 font-medium transition-colors"
      :to="{ name: 'Login' }"
    >
      {{ $t('auth.login') }}
    </RouterLink>
  </p>
</template>
