<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink } from 'vue-router';

import { requestPasswordReset } from '@/api/core/auth';
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { $t } from '@/locales';
import { resolveAuthError } from '../shared/auth-error';

defineOptions({ name: 'ForgotPasswordPage' });

const account = ref('');
const submitting = ref(false);
const errorMessage = ref('');
const submitted = ref(false);

async function handleSubmit(): Promise<void> {
  if (!account.value.trim()) {
    errorMessage.value = $t('auth.resetAccountRequired');
    return;
  }
  submitting.value = true;
  errorMessage.value = '';
  try {
    await requestPasswordReset(account.value.trim());
    submitted.value = true;
  } catch (error) {
    errorMessage.value = resolveAuthError(error);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="mb-8">
    <p class="text-primary-text mb-2 text-sm font-medium">
      {{ $t('auth.passwordHelp') }}
    </p>
    <h1 class="text-3xl font-semibold tracking-tight">
      {{ $t('auth.forgotTitle') }}
    </h1>
    <p class="text-muted-foreground mt-2 text-sm leading-6">
      {{ $t('auth.forgotDescription') }}
    </p>
  </div>

  <div
    v-if="submitted"
    class="bg-primary/6 border-primary/15 rounded-xl border p-5 text-center"
  >
    <QinIcon
      class="text-primary-text mx-auto size-8"
      icon="lucide:mail-check"
    />
    <p class="mt-3 text-sm leading-6">{{ $t('auth.resetSubmitted') }}</p>
  </div>
  <form
    v-else
    autocomplete="on"
    class="space-y-5"
    @submit.prevent="handleSubmit"
  >
    <div class="space-y-2">
      <label class="block text-sm font-medium" for="reset-account">{{
        $t('auth.account')
      }}</label>
      <Input
        id="reset-account"
        v-model="account"
        autocomplete="username"
        autofocus
        class="h-11 rounded-xl shadow-none"
        name="account"
        :placeholder="$t('auth.accountPlaceholder')"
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
      {{ submitting ? $t('auth.sending') : $t('auth.sendReset') }}
    </Button>
  </form>

  <RouterLink
    class="text-muted-foreground hover:text-primary-text mt-7 flex items-center justify-center gap-1.5 text-sm transition-colors"
    :to="{ name: 'Login' }"
  >
    <QinIcon class="size-4" icon="lucide:arrow-left" />
    {{ $t('auth.backToLogin') }}
  </RouterLink>
</template>
