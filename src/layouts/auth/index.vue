<script setup lang="ts">
import { computed } from 'vue';
import { RouterView } from 'vue-router';

import { QinLogo } from '@/components/core/base';
import { useSettingStore } from '@/store/modules/setting';
import AuthAppearance from './components/auth-appearance.vue';
import AuthBrandPanel from './components/auth-brand-panel.vue';

defineOptions({ name: 'AuthLayout' });

const settingStore = useSettingStore();
const appName = computed(() => settingStore.preferences.app.name);
const authPageLayout = computed(
  () => settingStore.preferences.app.authPageLayout,
);
const currentYear = new Date().getFullYear();
</script>

<template>
  <main
    :class="`is-${authPageLayout}`"
    class="auth-layout bg-background relative flex min-h-dvh overflow-x-hidden"
  >
    <div
      class="absolute top-4 right-4 left-3 z-20 flex min-w-0 items-start gap-3 sm:top-5 sm:right-6 sm:left-5"
    >
      <QinLogo
        class="auth-mobile-logo h-auto! min-h-10 min-w-0 flex-1"
        :text="appName"
      >
        <template #text>
          <span
            class="text-foreground text-sm leading-tight font-semibold whitespace-nowrap sm:text-base"
          >
            {{ appName }}
          </span>
        </template>
      </QinLogo>
      <AuthAppearance class="ml-auto shrink-0" />
    </div>

    <div class="auth-layout-shell flex min-h-dvh w-full">
      <AuthBrandPanel
        :app-name="appName"
        :current-year="currentYear"
        :dark="settingStore.isDark"
      />

      <section
        class="auth-form-panel relative flex min-h-dvh min-w-0 flex-col overflow-y-auto px-5 pt-24 pb-8 sm:px-8 sm:pt-24 sm:pb-10"
        :aria-label="$t('auth.authentication')"
      >
        <div class="auth-form-content mx-auto my-auto w-full max-w-[440px]">
          <RouterView />
        </div>
        <p
          class="auth-mobile-footer text-muted-foreground mt-10 text-center text-xs"
        >
          © {{ currentYear }} {{ appName }}
        </p>
      </section>
    </div>
  </main>
</template>

<style scoped>
.auth-form-panel {
  width: 35vw;
  flex: 0 0 35vw;
  padding-top: 5rem;
  padding-bottom: 5rem;
}

.is-panel-left .auth-layout-shell {
  flex-direction: row-reverse;
}

.is-panel-left :deep(.auth-brand-panel) {
  border-right: 0;
  border-left: 1px solid var(--auth-line);
}

/* 居中布局使用示例 HTML 的双栏玻璃容器，表单仍保留现有业务组件。 */
.is-panel-center {
  align-items: center;
  justify-content: center;
  padding: 24px;
  background:
    radial-gradient(
      ellipse at 18% 48%,
      color-mix(in srgb, var(--primary) 16%, transparent),
      transparent 56%
    ),
    radial-gradient(
      ellipse at 82% 18%,
      color-mix(in srgb, var(--primary) 10%, transparent),
      transparent 48%
    ),
    var(--background);
}

.is-panel-center .auth-layout-shell {
  width: min(1200px, calc(100vw - 48px));
  height: min(760px, calc(100dvh - 48px));
  min-height: 0;
  overflow: hidden;
  border: 0;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--background) 84%, transparent);
  box-shadow: 0 30px 80px rgb(15 23 42 / 16%);
  backdrop-filter: blur(24px) saturate(1.15);
}

.is-panel-center :deep(.auth-brand-panel) {
  width: 55%;
  min-height: 100%;
}

.is-panel-center .auth-form-panel {
  width: 45%;
  min-height: 100%;
  flex-basis: 45%;
  padding-top: 4rem;
  padding-bottom: 3rem;
}

:global(.dark) .is-panel-center .auth-layout-shell {
  background: rgb(18 24 45 / 55%);
  box-shadow: 0 34px 90px rgb(0 0 0 / 55%);
}

.auth-mobile-logo {
  display: none;
}

.auth-mobile-footer {
  display: none;
}

@media (max-width: 1600px) {
  .auth-form-panel {
    width: 40vw;
    flex-basis: 40vw;
  }
}

@media (max-width: 1180px) {
  .auth-layout,
  .is-panel-center {
    padding: 0;
  }

  .auth-layout-shell,
  .is-panel-center .auth-layout-shell {
    width: 100%;
    height: auto;
    min-height: 100dvh;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    backdrop-filter: none;
  }

  .auth-form-panel {
    width: 100%;
    flex: 1 1 100%;
  }

  .auth-mobile-logo {
    display: flex;
  }

  .auth-mobile-footer {
    display: block;
  }
}

@media (max-width: 639px) {
  .auth-form-panel {
    padding-top: 6rem;
    padding-bottom: 2rem;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .auth-form-content {
    animation: auth-form-enter 0.45s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .is-panel-left .auth-form-content {
    animation-name: auth-form-enter-left;
  }

  .is-panel-center .auth-layout-shell {
    animation: auth-shell-enter 0.5s cubic-bezier(0.16, 1, 0.3, 1);
  }
}

@keyframes auth-form-enter {
  from {
    opacity: 0;
    transform: translateX(18px);
  }

  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes auth-form-enter-left {
  from {
    opacity: 0;
    transform: translateX(-18px);
  }

  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes auth-shell-enter {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.98);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
</style>
