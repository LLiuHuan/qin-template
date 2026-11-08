<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  useTemplateRef,
  watch,
} from 'vue';
import { Eye, EyeOff } from 'lucide';

import { QinMorphIcon } from '@/components/core/base';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { FocusScope } from '@/components/ui/focus-scope';
import { Input } from '@/components/ui/input';
import { $t } from '@/locales';
import { storagePrefix } from '@/utils/storage';

defineOptions({ name: 'LayoutLockScreen' });

const props = withDefaults(
  defineProps<{
    userAccount?: string;
    userAvatar?: string;
    userId?: string;
    userName?: string;
  }>(),
  {
    userAccount: undefined,
    userAvatar: undefined,
    userId: undefined,
    userName: undefined,
  },
);

const emit = defineEmits<{
  logout: [];
  'update:locked': [locked: boolean];
}>();

const LEGACY_STORAGE_KEY = 'qin-admin:lock-screen';
const STORAGE_KEY = `${storagePrefix}lock-screen`;
/** 锁屏密码摘要与锁定标记分开存放，便于解锁成功后只清理凭据。 */
const SECRET_KEY = `${storagePrefix}lock-screen-secret`;
const MIN_LOCK_PASSWORD_LENGTH = 4;

/** setup 表示本次锁定还没有锁屏密码，需要先设置；unlock 表示可以直接解锁。 */
type LockMode = 'setup' | 'unlock';

interface StoredLockSecret {
  digest: string;
  salt: string;
  userId?: string;
}

const locked = ref(false);
const mode = ref<LockMode>('unlock');
const unlockPassword = ref('');
const unlockError = ref('');
const unlockHint = ref('');
const setupPassword = ref('');
const setupError = ref('');
const passwordVisible = ref(false);
const shaking = ref(false);
const submitting = ref(false);
let shakeTimer: ReturnType<typeof setTimeout> | undefined;
const passwordInputRef = useTemplateRef<{ $el?: HTMLElement }>('passwordInput');

const displayedUserName = computed(
  () => props.userName?.trim() || $t('lock.defaultUser'),
);
const userInitial = computed(() => displayedUserName.value.slice(0, 1));
/** 缺少 Web Crypto 时无法生成可信摘要，此时只提供“返回登录”。 */
const canUseLockPassword = computed(
  () => typeof crypto !== 'undefined' && Boolean(crypto.subtle),
);

function readStoredValue(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredValue(key: string, value: string): void {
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

/**
 * 读取锁屏密码摘要；账号变化后旧密码不再适用，直接丢弃。
 * 摘要与随机盐一起保存，避免明文落盘，但锁屏本身只是界面遮挡而非安全边界。
 */
function readLockSecret(): StoredLockSecret | undefined {
  const raw = readStoredValue(SECRET_KEY);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredLockSecret>;
    if (!parsed.digest || !parsed.salt) {
      removeStoredValue(SECRET_KEY);
      return undefined;
    }
    if (parsed.userId && props.userId && parsed.userId !== props.userId) {
      removeStoredValue(SECRET_KEY);
      return undefined;
    }
    return {
      digest: parsed.digest,
      salt: parsed.salt,
      userId: parsed.userId,
    };
  } catch {
    removeStoredValue(SECRET_KEY);
    return undefined;
  }
}

function createSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
}

/**
 * 锁屏密码只做加盐 SHA-256 摘要。
 * 它是本机的界面遮挡手段：真正的会话令牌仍在浏览器存储中，因此这里不宣称等同账号凭据保护。
 * The lock password uses a salted SHA-256 digest only.
 * It merely covers the screen locally: the real session token stays in browser storage, so this is not account-credential protection.
 */
async function hashLockPassword(
  password: string,
  salt: string,
): Promise<string> {
  const data = new TextEncoder().encode(`${salt}\u0000${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

function persistLockState(): void {
  writeStoredValue(
    STORAGE_KEY,
    JSON.stringify({ locked: true, userId: props.userId || undefined }),
  );
}

function resetUnlockForm(): void {
  unlockPassword.value = '';
  unlockError.value = '';
  unlockHint.value = '';
  passwordVisible.value = false;
}

function resetSetupForm(): void {
  setupPassword.value = '';
  setupError.value = '';
}

function clearLockState(): void {
  locked.value = false;
  submitting.value = false;
  mode.value = 'unlock';
  resetUnlockForm();
  resetSetupForm();
  removeStoredValue(STORAGE_KEY);
  removeStoredValue(LEGACY_STORAGE_KEY);
  removeStoredValue(SECRET_KEY);
}

/** 首次锁定需要先设置锁屏密码；已有密码时直接进入解锁。 */
function requestLock(): void {
  if (locked.value) return;
  resetUnlockForm();
  resetSetupForm();
  locked.value = true;
  persistLockState();
  mode.value = readLockSecret() ? 'unlock' : 'setup';
  void nextTick(() => passwordInputRef.value?.$el?.focus?.());
}

/** 出错时重启动画，让连续输错也有明确反馈。 */
async function shakeForm(): Promise<void> {
  shaking.value = false;
  await nextTick();
  shaking.value = true;
  if (shakeTimer) clearTimeout(shakeTimer);
  shakeTimer = setTimeout(() => {
    shaking.value = false;
  }, 420);
}

async function submitSetup(): Promise<void> {
  setupError.value = '';
  const password = setupPassword.value;
  if (password.length < MIN_LOCK_PASSWORD_LENGTH) {
    setupError.value = $t('lock.setupPasswordTooShort', {
      min: MIN_LOCK_PASSWORD_LENGTH,
    });
    return;
  }
  if (!canUseLockPassword.value) {
    setupError.value = $t('lock.setupUnsupported');
    return;
  }

  submitting.value = true;
  try {
    const salt = createSalt();
    const digest = await hashLockPassword(password, salt);
    writeStoredValue(
      SECRET_KEY,
      JSON.stringify({ digest, salt, userId: props.userId || undefined }),
    );
    resetSetupForm();
    resetUnlockForm();
    mode.value = 'unlock';
    unlockHint.value = $t('lock.setupDone');
    void nextTick(() => passwordInputRef.value?.$el?.focus?.());
  } catch {
    setupError.value = $t('lock.setupUnsupported');
  } finally {
    submitting.value = false;
  }
}

async function unlock(): Promise<void> {
  unlockError.value = '';
  const password = unlockPassword.value;
  if (!password) {
    unlockError.value = $t('lock.passwordRequired');
    return;
  }
  if (!canUseLockPassword.value) {
    unlockError.value = $t('lock.setupUnsupported');
    return;
  }

  const secret = readLockSecret();
  if (!secret) {
    // 摘要丢失（例如被清理存储）时回到设置流程，而不是把使用者挡在锁屏外。
    mode.value = 'setup';
    unlockHint.value = '';
    resetUnlockForm();
    return;
  }

  submitting.value = true;
  try {
    const digest = await hashLockPassword(password, secret.salt);
    if (digest !== secret.digest) {
      unlockError.value = $t('lock.passwordError');
      unlockPassword.value = '';
      void shakeForm();
      return;
    }
    clearLockState();
  } catch {
    unlockError.value = $t('lock.verifyError');
  } finally {
    submitting.value = false;
  }
}

/** 忘记锁屏密码时走完整退出流程：清理本地会话并跳转登录页。 */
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
      readStoredValue(STORAGE_KEY) ?? readStoredValue(LEGACY_STORAGE_KEY);
    if (!storedValue) return;

    const stored = JSON.parse(storedValue) as {
      locked?: boolean;
      userId?: string;
    };
    const belongsToCurrentUser =
      !stored.userId || !props.userId || stored.userId === props.userId;
    if (stored.locked && belongsToCurrentUser) {
      locked.value = true;
      mode.value = readLockSecret() ? 'unlock' : 'setup';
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
      class="art-lock-screen qin-theme-grid-background fixed inset-0 z-100 flex min-h-dvh items-center justify-center overflow-auto p-5"
    >
      <!-- 锁定期间循环约束键盘焦点，避免焦点进入遮罩后的设置与布局控件。 -->
      <FocusScope as-child loop trapped>
        <section
          :aria-label="$t('header.lockScreen')"
          aria-modal="true"
          class="art-lock-content relative z-10 flex w-full max-w-80 flex-col items-center"
          role="dialog"
        >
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
            <h1 class="mt-3 text-base font-medium">{{ displayedUserName }}</h1>
          </div>

          <!-- 首次锁定：设置一次锁屏密码；随时可以返回登录。 -->
          <form
            v-if="mode === 'setup'"
            :class="{ 'animate-lock-shake': shaking }"
            class="mt-5 w-full px-2.5"
            @submit.prevent="submitSetup"
          >
            <p class="mb-3 text-sm font-medium">
              {{ $t('lock.setupTitle') }}
            </p>
            <div class="space-y-2">
              <Input
                v-model="setupPassword"
                :aria-label="$t('lock.setupPassword')"
                autocomplete="new-password"
                class="bg-background/75 h-10 shadow-sm backdrop-blur-sm"
                :disabled="submitting"
                :placeholder="$t('lock.setupPassword')"
                :type="passwordVisible ? 'text' : 'password'"
                @update:model-value="setupError = ''"
              />
            </div>
            <p class="text-muted-foreground mt-2 text-xs leading-5">
              {{ $t('lock.setupHint') }}
            </p>
            <p
              v-if="setupError"
              class="text-destructive mt-2 text-xs leading-5"
              role="alert"
            >
              {{ setupError }}
            </p>

            <Button
              class="mt-3 h-10 w-full"
              :disabled="submitting || !canUseLockPassword"
              type="submit"
            >
              {{ $t('lock.setupSubmit') }}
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

          <!-- 已有锁屏密码：解锁，或直接返回登录。 -->
          <form
            v-else
            :class="{ 'animate-lock-shake': shaking }"
            class="mt-5 w-full px-2.5"
            @submit.prevent="unlock"
          >
            <!-- 为浏览器密码管理器提供账号上下文，不在视觉界面重复展示账号。 -->
            <input
              autocomplete="username"
              name="username"
              type="hidden"
              :value="userAccount || displayedUserName"
            />
            <div class="relative">
              <Input
                ref="passwordInput"
                v-model="unlockPassword"
                :aria-label="$t('lock.unlockAria')"
                autocomplete="current-password"
                class="bg-background/75 h-10 pr-10 shadow-sm backdrop-blur-sm"
                :disabled="submitting"
                :placeholder="$t('lock.prompt')"
                :type="passwordVisible ? 'text' : 'password'"
                @update:model-value="unlockError = ''"
              />
              <button
                :aria-label="
                  passwordVisible
                    ? $t('lock.hidePassword')
                    : $t('lock.showPassword')
                "
                class="text-muted-foreground hover:text-foreground absolute top-1/2 right-1 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md transition-colors disabled:pointer-events-none disabled:opacity-50"
                :disabled="submitting"
                type="button"
                @click="passwordVisible = !passwordVisible"
              >
                <QinMorphIcon
                  class="size-4"
                  :icon="passwordVisible ? EyeOff : Eye"
                />
              </button>
            </div>

            <p
              v-if="unlockError"
              class="text-destructive mt-2 text-xs leading-5"
              role="alert"
            >
              {{ unlockError }}
            </p>
            <p
              v-else-if="unlockHint"
              class="text-muted-foreground mt-2 text-xs leading-5"
            >
              {{ unlockHint }}
            </p>

            <Button
              class="mt-3 h-10 w-full"
              :disabled="submitting || !canUseLockPassword"
              type="submit"
            >
              {{ submitting ? $t('lock.verifying') : $t('lock.unlock') }}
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
