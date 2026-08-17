<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useNow } from '@vueuse/core';

import { QinIcon } from '@/components/core/base';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { $t } from '@/locales';
import { storagePrefix } from '@/utils/storage';

defineOptions({ name: 'LayoutLockScreen' });

const props = withDefaults(
  defineProps<{
    appName?: string;
    locale?: string;
    timezone?: string;
    userAvatar?: string;
    userName?: string;
  }>(),
  {
    appName: 'Qin Admin',
    locale: 'zh-CN',
    timezone: 'Asia/Shanghai',
    userAvatar: undefined,
    userName: undefined,
  },
);

const emit = defineEmits<{
  logout: [];
  'update:locked': [locked: boolean];
}>();

const LEGACY_STORAGE_KEY = 'qin-admin:lock-screen';
const STORAGE_KEY = `${storagePrefix}lock-screen`;
const setupOpen = ref(false);
const locked = ref(false);
const setupPassword = ref('');
const unlockPassword = ref('');
const passwordDigest = ref('');
const setupError = ref('');
const unlockError = ref('');
const now = useNow({ interval: 1000 });

const displayedUserName = computed(
  () => props.userName?.trim() || $t('lock.defaultUser'),
);
const userInitial = computed(() => displayedUserName.value.slice(0, 1));
const formattedTime = computed(() =>
  new Intl.DateTimeFormat(props.locale, {
    hour: '2-digit',
    hour12: false,
    minute: '2-digit',
    second: '2-digit',
    timeZone: props.timezone,
  }).format(now.value),
);
const formattedDate = computed(() =>
  new Intl.DateTimeFormat(props.locale, {
    dateStyle: 'full',
    timeZone: props.timezone,
  }).format(now.value),
);

/** 只保存密码摘要，避免在会话存储中留下可直接读取的明文密码。 */
async function createDigest(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function readSessionValue(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionValue(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // 锁屏仍在当前页面内生效，存储不可用时仅无法跨刷新恢复。
  }
}

function removeSessionValue(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // 浏览器禁用会话存储时无需继续处理。
  }
}

function persistLockState() {
  writeSessionValue(
    STORAGE_KEY,
    JSON.stringify({ digest: passwordDigest.value, locked: locked.value }),
  );
}

function clearLockState() {
  locked.value = false;
  passwordDigest.value = '';
  setupPassword.value = '';
  unlockPassword.value = '';
  setupError.value = '';
  unlockError.value = '';
  removeSessionValue(STORAGE_KEY);
}

/** 由顶栏按钮或全局快捷键调用，弹出密码设置窗口。 */
function requestLock() {
  if (locked.value) return;
  setupPassword.value = '';
  setupError.value = '';
  setupOpen.value = true;
}

async function confirmLock() {
  const password = setupPassword.value.trim();
  if (!password) {
    setupError.value = $t('lock.passwordRequired');
    return;
  }
  if (password.length < 4) {
    setupError.value = $t('lock.passwordTooShort');
    return;
  }

  try {
    passwordDigest.value = await createDigest(password);
  } catch {
    setupError.value = $t('lock.storageError');
    return;
  }
  locked.value = true;
  setupOpen.value = false;
  setupPassword.value = '';
  persistLockState();
}

async function unlock() {
  if (!unlockPassword.value) {
    unlockError.value = $t('lock.passwordRequired');
    return;
  }

  let digest = '';
  try {
    digest = await createDigest(unlockPassword.value);
  } catch {
    unlockError.value = $t('lock.verifyError');
    return;
  }
  if (digest !== passwordDigest.value) {
    unlockError.value = $t('lock.passwordError');
    unlockPassword.value = '';
    return;
  }
  clearLockState();
}

function handleLogout() {
  clearLockState();
  emit('logout');
}

/**
 * 在组件首次渲染前恢复锁屏状态，避免刷新页面时先短暂露出后台内容。
 * 会话数据损坏时直接清理，不让异常状态阻断应用启动。
 */
function restoreLockState() {
  try {
    const storedValue =
      readSessionValue(STORAGE_KEY) ??
      readSessionValue(LEGACY_STORAGE_KEY) ??
      '{}';
    const stored = JSON.parse(storedValue) as {
      digest?: string;
      locked?: boolean;
    };
    if (stored.locked && stored.digest) {
      passwordDigest.value = stored.digest;
      locked.value = true;
      writeSessionValue(STORAGE_KEY, storedValue);
    }
    if (LEGACY_STORAGE_KEY !== STORAGE_KEY) {
      removeSessionValue(LEGACY_STORAGE_KEY);
    }
  } catch {
    removeSessionValue(STORAGE_KEY);
  }
}

restoreLockState();

watch(locked, (value) => emit('update:locked', value), { immediate: true });

defineExpose({ clearLockState, requestLock });
</script>

<template>
  <Dialog v-model:open="setupOpen">
    <DialogContent class="sm:max-w-105">
      <DialogHeader>
        <div
          class="bg-primary/10 text-primary mb-1 flex size-10 items-center justify-center rounded-xl"
        >
          <QinIcon class="size-5" icon="lucide:lock-keyhole" />
        </div>
        <DialogTitle>{{ $t('lock.title') }}</DialogTitle>
        <DialogDescription>
          {{ $t('lock.description') }}
        </DialogDescription>
      </DialogHeader>
      <form class="space-y-2" @submit.prevent="confirmLock">
        <Input
          v-model="setupPassword"
          :aria-label="$t('lock.setupAria')"
          autocomplete="new-password"
          autofocus
          :placeholder="$t('lock.passwordPlaceholder')"
          type="password"
          @update:model-value="setupError = ''"
        />
        <p v-if="setupError" class="text-destructive text-xs">
          {{ setupError }}
        </p>
      </form>
      <DialogFooter>
        <Button variant="outline" @click="setupOpen = false">
          {{ $t('common.cancel') }}
        </Button>
        <Button @click="confirmLock">
          <QinIcon class="size-4" icon="lucide:lock" />
          {{ $t('lock.confirm') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="opacity-0"
    leave-active-class="transition duration-200 ease-in"
    leave-to-class="opacity-0"
  >
    <div
      v-if="locked"
      class="bg-background fixed inset-0 z-[100] flex min-h-dvh overflow-auto"
    >
      <div
        class="from-primary/15 via-background to-background relative hidden flex-1 overflow-hidden bg-gradient-to-br lg:block"
      >
        <div
          class="bg-primary/10 absolute -top-24 -left-24 size-96 rounded-full blur-3xl"
        ></div>
        <div
          class="bg-primary/10 absolute right-10 bottom-10 size-72 rounded-full blur-3xl"
        ></div>
        <div class="relative flex h-full flex-col justify-between p-12">
          <div class="flex items-center gap-3 text-lg font-semibold">
            <span
              class="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-xl shadow-sm"
            >
              Q
            </span>
            {{ appName }}
          </div>
          <div>
            <p class="text-foreground text-6xl font-light tracking-tight">
              {{ formattedTime }}
            </p>
            <p class="text-muted-foreground mt-4 text-lg">
              {{ formattedDate }}
            </p>
          </div>
          <p class="text-muted-foreground text-sm">
            {{ $t('lock.locked') }}
          </p>
        </div>
      </div>

      <main
        class="bg-background flex w-full items-center justify-center p-6 lg:w-[480px]"
      >
        <form class="w-full max-w-sm" @submit.prevent="unlock">
          <div class="mb-8 flex flex-col items-center text-center">
            <Avatar class="ring-background size-20 shadow-md ring-4">
              <AvatarImage
                v-if="userAvatar"
                :alt="displayedUserName"
                :src="userAvatar"
              />
              <AvatarFallback class="bg-primary/10 text-primary text-2xl">
                {{ userInitial }}
              </AvatarFallback>
            </Avatar>
            <h1 class="mt-5 text-xl font-semibold">{{ displayedUserName }}</h1>
            <p class="text-muted-foreground mt-1 text-sm">
              {{ $t('lock.prompt') }}
            </p>
          </div>

          <div class="space-y-2">
            <div class="relative">
              <QinIcon
                class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                icon="lucide:key-round"
              />
              <Input
                v-model="unlockPassword"
                :aria-label="$t('lock.unlockAria')"
                autocomplete="current-password"
                autofocus
                class="h-11 pl-9"
                :placeholder="$t('lock.passwordRequired')"
                type="password"
                @update:model-value="unlockError = ''"
              />
            </div>
            <p v-if="unlockError" class="text-destructive text-xs">
              {{ unlockError }}
            </p>
          </div>

          <Button class="mt-4 h-11 w-full" type="submit">
            <QinIcon class="size-4" icon="lucide:unlock" />
            {{ $t('lock.unlock') }}
          </Button>
          <Button
            class="text-muted-foreground mt-2 w-full"
            type="button"
            variant="ghost"
            @click="handleLogout"
          >
            {{ $t('user.logout') }}
          </Button>
        </form>
      </main>
    </div>
  </Transition>
</template>
