<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { FocusScope } from 'reka-ui';

import { QinIcon } from '@/components/core/base';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { $t } from '@/locales';
import { storagePrefix } from '@/utils/storage';

defineOptions({ name: 'LayoutLockScreen' });

const props = withDefaults(
  defineProps<{
    canVerifyPassword?: boolean;
    userAccount?: string;
    userAvatar?: string;
    userId?: string;
    userName?: string;
    verifyPassword?: (password: string) => Promise<boolean>;
  }>(),
  {
    canVerifyPassword: false,
    userAccount: undefined,
    userAvatar: undefined,
    userId: undefined,
    userName: undefined,
    verifyPassword: undefined,
  },
);

const emit = defineEmits<{
  logout: [];
  'update:locked': [locked: boolean];
}>();

const LEGACY_STORAGE_KEY = 'qin-admin:lock-screen';
const STORAGE_KEY = `${storagePrefix}lock-screen`;
const locked = ref(false);
const unlockPassword = ref('');
const unlockError = ref('');
const unlockPasswordVisible = ref(false);
const unlockShaking = ref(false);
const unlocking = ref(false);
let shakeTimer: ReturnType<typeof setTimeout> | undefined;

const displayedUserName = computed(
  () => props.userName?.trim() || $t('lock.defaultUser'),
);
const userInitial = computed(() => displayedUserName.value.slice(0, 1));

function readLocalValue(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalValue(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 存储不可用时当前页面仍保持锁定，但无法跨刷新恢复。
  }
}

function removeStoredValue(key: string): void {
  try {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  } catch {
    // 浏览器禁用存储时无需继续清理。
  }
}

function persistLockState(): void {
  writeLocalValue(
    STORAGE_KEY,
    JSON.stringify({ locked: true, userId: props.userId || undefined }),
  );
}

function clearLockState(): void {
  locked.value = false;
  unlocking.value = false;
  unlockPassword.value = '';
  unlockError.value = '';
  unlockPasswordVisible.value = false;
  removeStoredValue(STORAGE_KEY);
  removeStoredValue(LEGACY_STORAGE_KEY);
}

/** 顶栏按钮或全局快捷键触发后立即锁定，不再创建独立的前端锁屏密码。 */
function requestLock(): void {
  if (locked.value) return;
  unlockPassword.value = '';
  unlockError.value = '';
  unlockPasswordVisible.value = false;
  locked.value = true;
  persistLockState();
}

/** 密码错误时重启动画，让连续输错也有明确反馈。 */
async function shakeUnlockForm(): Promise<void> {
  unlockShaking.value = false;
  await nextTick();
  unlockShaking.value = true;
  if (shakeTimer) clearTimeout(shakeTimer);
  shakeTimer = setTimeout(() => {
    unlockShaking.value = false;
  }, 420);
}

/**
 * 使用当前账号的真实登录密码重新认证。
 * 具体接口由 SessionStore 的认证适配器负责，锁屏组件不感知后端协议。
 */
async function unlock(): Promise<void> {
  if (!props.canVerifyPassword || !props.verifyPassword) {
    unlockError.value = $t('lock.reauthenticationRequired');
    return;
  }
  if (!unlockPassword.value) {
    unlockError.value = $t('lock.passwordRequired');
    return;
  }

  unlocking.value = true;
  unlockError.value = '';
  try {
    const verified = await props.verifyPassword(unlockPassword.value);
    if (!verified) {
      unlockError.value = $t('lock.passwordError');
      unlockPassword.value = '';
      void shakeUnlockForm();
      return;
    }
    clearLockState();
  } catch {
    unlockError.value = $t('lock.verifyError');
  } finally {
    unlocking.value = false;
  }
}

function handleLogout(): void {
  clearLockState();
  emit('logout');
}

/**
 * 恢复与当前账号匹配的持久锁定状态。
 * 旧版会话摘要含有 digest 时也只恢复 locked 标记，不再使用前端摘要验密。
 */
function restoreLockState(): void {
  try {
    const storedValue =
      readLocalValue(STORAGE_KEY) ??
      readLocalValue(LEGACY_STORAGE_KEY) ??
      sessionStorage.getItem(STORAGE_KEY) ??
      sessionStorage.getItem(LEGACY_STORAGE_KEY);
    if (!storedValue) return;

    const stored = JSON.parse(storedValue) as {
      locked?: boolean;
      userId?: string;
    };
    const belongsToCurrentUser =
      !stored.userId || !props.userId || stored.userId === props.userId;
    if (stored.locked && belongsToCurrentUser) {
      locked.value = true;
      persistLockState();
    } else {
      removeStoredValue(STORAGE_KEY);
    }
    removeStoredValue(LEGACY_STORAGE_KEY);
  } catch {
    removeStoredValue(STORAGE_KEY);
    removeStoredValue(LEGACY_STORAGE_KEY);
  }
}

restoreLockState();

watch(locked, (value) => emit('update:locked', value), { immediate: true });

onBeforeUnmount(() => {
  if (shakeTimer) clearTimeout(shakeTimer);
});

defineExpose({ clearLockState, requestLock });
</script>

<template>
  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="opacity-0"
    leave-active-class="transition duration-200 ease-in"
    leave-to-class="opacity-0"
  >
    <div
      v-if="locked"
      class="art-lock-screen qin-theme-grid-background fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-auto p-5"
    >
      <!-- 锁定期间循环约束键盘焦点，避免焦点进入遮罩后的设置与布局控件。 -->
      <FocusScope as-child loop trapped>
        <section
          :aria-label="$t('header.lockScreen')"
          aria-modal="true"
          class="art-lock-content relative z-10 flex w-full max-w-80 flex-col items-center"
          role="dialog"
        >
          <form
            :class="{ 'animate-lock-shake': unlockShaking }"
            class="w-full px-2.5"
            @submit.prevent="unlock"
          >
            <!-- 为浏览器密码管理器提供账号上下文，不在视觉界面重复展示账号。 -->
            <input
              autocomplete="username"
              name="username"
              type="hidden"
              :value="userAccount || displayedUserName"
            />
            <div class="flex flex-col items-center text-center">
              <Avatar class="mt-5 size-16 shadow-sm">
                <AvatarImage
                  v-if="userAvatar"
                  :alt="displayedUserName"
                  :src="userAvatar"
                />
                <AvatarFallback class="bg-primary/10 text-primary text-2xl">
                  {{ userInitial }}
                </AvatarFallback>
              </Avatar>
              <h1 class="mt-3 mb-3.5 text-base font-medium">
                {{ displayedUserName }}
              </h1>
            </div>

            <div class="mt-5 space-y-2">
              <div class="relative">
                <Input
                  v-model="unlockPassword"
                  :aria-label="$t('lock.unlockAria')"
                  autocomplete="current-password"
                  class="bg-background/75 h-10 pr-10 shadow-sm backdrop-blur-sm"
                  :disabled="unlocking || !canVerifyPassword"
                  :placeholder="$t('lock.prompt')"
                  :type="unlockPasswordVisible ? 'text' : 'password'"
                  @update:model-value="unlockError = ''"
                />
                <button
                  :aria-label="
                    unlockPasswordVisible
                      ? $t('lock.hidePassword')
                      : $t('lock.showPassword')
                  "
                  class="text-muted-foreground hover:text-foreground absolute top-1/2 right-1 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md transition-colors disabled:pointer-events-none disabled:opacity-50"
                  :disabled="unlocking || !canVerifyPassword"
                  type="button"
                  @click="unlockPasswordVisible = !unlockPasswordVisible"
                >
                  <QinIcon
                    class="size-4"
                    :icon="
                      unlockPasswordVisible ? 'lucide:eye-off' : 'lucide:eye'
                    "
                  />
                </button>
              </div>
              <p
                v-if="unlockError || !canVerifyPassword"
                class="text-destructive text-xs leading-5"
                role="alert"
              >
                {{ unlockError || $t('lock.reauthenticationRequired') }}
              </p>
            </div>

            <Button
              class="mt-2 h-10 w-full"
              :disabled="unlocking || !canVerifyPassword"
              type="submit"
            >
              {{ unlocking ? $t('lock.verifying') : $t('lock.unlock') }}
            </Button>
            <Button
              class="text-muted-foreground hover:text-primary mt-2.5 w-full hover:bg-transparent"
              type="button"
              variant="ghost"
              @click="handleLogout"
            >
              {{ $t('lock.relogin') }}
            </Button>
          </form>
        </section>
      </FocusScope>
    </div>
  </Transition>
</template>

<style scoped>
.animate-lock-shake {
  animation: lock-shake 0.4s ease-in-out;
}

/* 保留 art-design 的无卡片结构，背景与登录页共用主题网格。 */
.art-lock-content {
  animation: lock-panel-enter 0.3s ease-out;
}

@keyframes lock-panel-enter {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes lock-shake {
  0%,
  100% {
    transform: translateX(0);
  }

  25% {
    transform: translateX(-8px);
  }

  50% {
    transform: translateX(8px);
  }

  75% {
    transform: translateX(-4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .animate-lock-shake {
    animation: none;
  }

  .art-lock-content {
    animation: none;
  }
}
</style>
