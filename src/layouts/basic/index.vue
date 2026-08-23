<script setup lang="ts">
import { defineAsyncComponent, ref } from 'vue';
import { useTimeoutFn } from '@vueuse/core';

import LayoutHeaderActions from '@/components/core/layouts/components/layout-header-actions.vue';
import LayoutCheckUpdates from '@/components/core/layouts/components/layout-check-updates.vue';
import LayoutLockScreen from '@/components/core/layouts/components/layout-lock-screen.vue';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { QinLayout } from '@/components/core/layouts/qin-layout';
import { useAccessStore } from '@/store/modules/access';
import { useBasicLayout } from './hooks/use-basic-layout';

defineOptions({ name: 'BasicLayout' });

// 偏好面板默认关闭，按需加载可显著缩小后台首屏脚本。
const QinSetting = defineAsyncComponent(
  () => import('@/components/core/layouts/qin-setting/index.vue'),
);
const preferencesOpen = ref(false);
const accessStore = useAccessStore();

const {
  footerText,
  handleExpiredLogin,
  handleLocaleChange,
  handleLogout,
  handleMenuSelect,
  handleRefresh,
  handleThemeToggle,
  handleTimezoneChange,
  headerTheme,
  menus,
  preferences,
  requestLock,
  screenLocked,
  sessionStore,
  settingStore,
  sidebarSubTheme,
  sidebarTheme,
  verifyLockPassword,
} = useBasicLayout();
const loginSuccessUser = ref(sessionStore.consumeLoginSuccess());
const { start: startLoginSuccessTimer } = useTimeoutFn(
  () => {
    loginSuccessUser.value = undefined;
  },
  3500,
  { immediate: false },
);
if (loginSuccessUser.value) startLoginSuccessTimer();
</script>

<template>
  <QinLayout
    :breadcrumb-enable="preferences.breadcrumb.enable"
    :breadcrumb-hide-only-one="preferences.breadcrumb.hideOnlyOne"
    :breadcrumb-show-home="preferences.breadcrumb.showHome"
    :breadcrumb-show-icon="preferences.breadcrumb.showIcon"
    :breadcrumb-style-type="preferences.breadcrumb.styleType"
    :content-compact="preferences.content.compact"
    :content-compact-width="preferences.content.compactWidth"
    :content-inert="screenLocked"
    :content-padding="preferences.content.padding"
    :content-padding-bottom="preferences.content.paddingBottom"
    :content-padding-left="preferences.content.paddingLeft"
    :content-padding-right="preferences.content.paddingRight"
    :content-padding-top="preferences.content.paddingTop"
    :transition-enable="preferences.transition.enable"
    :transition-loading="preferences.transition.loading"
    :transition-name="preferences.transition.name"
    :tabbar-draggable="preferences.tabbar.draggable"
    :tabbar-enable="preferences.tabbar.enable"
    :tabbar-height="preferences.tabbar.height"
    :tabbar-keep-alive="preferences.tabbar.keepAlive"
    :tabbar-max-count="preferences.tabbar.maxCount"
    :tabbar-middle-click-to-close="preferences.tabbar.middleClickToClose"
    :tabbar-persist="preferences.tabbar.persist"
    :tabbar-show-icon="preferences.tabbar.showIcon"
    :tabbar-show-maximize="preferences.tabbar.showMaximize"
    :tabbar-show-more="preferences.tabbar.showMore"
    :tabbar-show-refresh="preferences.tabbar.showRefresh"
    :tabbar-style-type="preferences.tabbar.styleType"
    :tabbar-visit-history="preferences.tabbar.visitHistory"
    :tabbar-wheelable="preferences.tabbar.wheelable"
    :footer-enable="preferences.footer.enable"
    :footer-fixed="preferences.footer.fixed"
    :footer-height="preferences.footer.height"
    :header-enable="preferences.header.enable"
    :header-height="preferences.header.height"
    :header-hidden="preferences.header.hidden"
    :header-menu-align="preferences.header.menuAlign"
    :header-mode="preferences.header.mode"
    :header-toggle-sidebar-button="preferences.widget.sidebarToggle"
    :header-theme="headerTheme"
    :layout="preferences.layout.layout"
    :menus="menus"
    :side-collapse-width="preferences.sidebar.collapseWidth"
    :sidebar-collapsed="preferences.sidebar.collapsed"
    :sidebar-extra-collapsed="preferences.sidebar.extraCollapse"
    :sidebar-extra-collapsed-width="preferences.sidebar.extraCollapsedWidth"
    :sidebar-extra-fixed="preferences.sidebar.extraFixed"
    :sidebar-fixed-button="preferences.sidebar.fixedButton"
    :sidebar-auto-activate-child="preferences.sidebar.autoActivateChild"
    :sidebar-collapsed-button="preferences.sidebar.collapsedButton"
    :sidebar-collapsed-show-title="preferences.sidebar.collapsedShowTitle"
    :sidebar-draggable="preferences.sidebar.draggable"
    :sidebar-enable="preferences.sidebar.enable"
    :sidebar-hidden="preferences.sidebar.hidden"
    :sidebar-expand-on-hover="preferences.sidebar.expandOnHover"
    :sidebar-mixed-width="preferences.sidebar.mixedWidth"
    :sidebar-mixed-collapsed="preferences.sidebar.mixedCollapse"
    :sidebar-theme="sidebarTheme"
    :sidebar-theme-sub="sidebarSubTheme"
    :sidebar-width="preferences.sidebar.width"
    :navigation-accordion="preferences.navigation.accordion"
    :navigation-style-type="preferences.navigation.styleType"
    :footer-text="footerText"
    :title="preferences.app.name"
    @update:sidebar-collapsed="preferences.sidebar.collapsed = $event"
    @update:sidebar-extra-collapsed="preferences.sidebar.extraCollapse = $event"
    @update:sidebar-extra-fixed="preferences.sidebar.extraFixed = $event"
    @update:sidebar-mixed-collapsed="preferences.sidebar.mixedCollapse = $event"
    @update:sidebar-width="preferences.sidebar.width = $event"
  >
    <template #header-right>
      <LayoutHeaderActions
        :dark="settingStore.isDark"
        :locale="preferences.app.locale"
        :menus="menus"
        :enable-search-shortcut="
          preferences.shortcutKeys.enable &&
          preferences.shortcutKeys.globalSearch
        "
        :show-fullscreen="preferences.widget.fullscreen"
        :show-global-search="preferences.widget.globalSearch"
        :show-language-toggle="preferences.widget.languageToggle"
        :show-lock-screen="preferences.widget.lockScreen"
        :show-notification="preferences.widget.notification"
        :show-preferences="
          preferences.app.preferencesButtonPosition === 'header'
        "
        :show-refresh="preferences.widget.refresh"
        :show-theme-toggle="preferences.widget.themeToggle"
        :show-timezone="preferences.widget.timezone"
        :timezone="preferences.app.timezone"
        :user-account="sessionStore.loginAccount"
        :user-avatar="sessionStore.user?.avatar"
        :user-description="sessionStore.user?.description"
        :user-email="sessionStore.user?.email"
        :user-name="sessionStore.displayName"
        @locale-change="handleLocaleChange"
        @lock="requestLock"
        @logout="handleLogout"
        @menu-select="handleMenuSelect"
        @preferences="preferencesOpen = true"
        @refresh="handleRefresh"
        @theme-toggle="handleThemeToggle"
        @timezone-change="handleTimezoneChange"
      />
    </template>
    <template #extra>
      <AlertDialog :open="accessStore.loginExpired">
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{{
              $t('user.sessionExpiredTitle')
            }}</AlertDialogTitle>
            <AlertDialogDescription>
              {{ $t('user.sessionExpiredDescription') }}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction @click="handleExpiredLogin">
              {{ $t('user.loginAgain') }}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <QinSetting
        v-model:open="preferencesOpen"
        :show-floating-trigger="
          preferences.app.preferencesButtonPosition === 'floating'
        "
        @clear-and-logout="handleLogout"
      />
      <LayoutCheckUpdates
        v-if="preferences.app.enableCheckUpdates"
        :interval="preferences.app.checkUpdatesInterval"
      />
      <LayoutLockScreen
        ref="lockScreenRef"
        :can-verify-password="Boolean(sessionStore.loginAccount)"
        :user-account="sessionStore.loginAccount"
        :user-avatar="sessionStore.user?.avatar"
        :user-id="sessionStore.user?.id"
        :user-name="sessionStore.displayName"
        :verify-password="verifyLockPassword"
        @logout="handleLogout"
        @update:locked="screenLocked = $event"
      />
    </template>
  </QinLayout>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-y-2 opacity-0"
    leave-active-class="transition duration-150 ease-in"
    leave-to-class="translate-y-2 opacity-0"
  >
    <div
      v-if="loginSuccessUser"
      class="border-border bg-popover text-popover-foreground fixed top-4 right-4 z-[300] w-[min(22rem,calc(100vw-2rem))] rounded-xl border p-4 shadow-lg"
      role="status"
    >
      <p class="text-sm font-semibold">{{ $t('user.loginSuccessTitle') }}</p>
      <p class="text-muted-foreground mt-1 text-sm">
        {{ $t('user.loginSuccessDescription', { name: loginSuccessUser }) }}
      </p>
    </div>
  </Transition>
</template>
