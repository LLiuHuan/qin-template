<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useEventListener } from '@vueuse/core';
import { Pin, PinOff } from 'lucide';

import { notify, QinIcon, QinMorphIcon } from '@/components/core/base';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLayoutScrollLock } from '@/composables/use-scroll-lock';
import { $t } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import {
  clearApplicationStorage,
  localStg,
  storageLocalKeys,
} from '@/utils/storage';
import AppearanceSettings from './components/appearance-settings.vue';

/*
 * 只有「外观」是默认页签，必须随偏好面板一起加载；
 * 其余三个页签按需加载，避免打开面板时一次性挂载四棵子树
 * （实测首开会有 50ms 级长任务，主要来自这里的同步渲染）。
 */
const loadLayoutPreferences = () =>
  import('./components/layout-preferences.vue');
const loadShortcutSettings = () => import('./components/shortcut-settings.vue');
const loadGeneralSettings = () => import('./components/general-settings.vue');
const LayoutPreferences = defineAsyncComponent(loadLayoutPreferences);
const ShortcutSettings = defineAsyncComponent(loadShortcutSettings);
const GeneralSettings = defineAsyncComponent(loadGeneralSettings);
/*
 * 异步组件首次渲染会有短暂空白，用最小高度的占位撑住布局，
 * 避免页签内容区高度从 0 跳到真实高度时出现一次回流闪烁。
 */
const SETTINGS_FALLBACK_MIN_HEIGHT = 280;

defineOptions({ name: 'QinSetting' });

const props = withDefaults(
  defineProps<{
    showFloatingTrigger?: boolean;
  }>(),
  {
    showFloatingTrigger: true,
  },
);

const settingStore = useSettingStore();
const tabbarStore = useTabbarStore();
const preferences = settingStore.preferences;
const open = defineModel<boolean>('open', { default: false });
// 偏好设置打开期间锁住布局滚动容器，避免弹层后面的内容跟着滚动
useLayoutScrollLock(open);
const FLOATING_BUTTON_DEFAULT_CENTER_RATIO = 0.42;
const FLOATING_BUTTON_FALLBACK_SIZE = 40;
const FLOATING_BUTTON_VIEWPORT_GAP = 12;
const storedFloatingButtonPosition = localStg.get(
  storageLocalKeys.preferencesFloatingButtonPosition,
);
const initialFloatingButtonSide =
  storedFloatingButtonPosition?.side === 'left' ? 'left' : 'right';
const storedFloatingButtonTop = storedFloatingButtonPosition?.top;
const initialFloatingButtonTop =
  typeof storedFloatingButtonTop === 'number' &&
  Number.isFinite(storedFloatingButtonTop)
    ? storedFloatingButtonTop
    : Math.round(
        (globalThis.innerHeight || 800) * FLOATING_BUTTON_DEFAULT_CENTER_RATIO -
          FLOATING_BUTTON_FALLBACK_SIZE / 2,
      );
const floatingButtonPosition = ref({
  left:
    initialFloatingButtonSide === 'left'
      ? 0
      : Math.max(
          0,
          (globalThis.innerWidth || 1024) - FLOATING_BUTTON_FALLBACK_SIZE,
        ),
  side: initialFloatingButtonSide as 'left' | 'right',
  top: initialFloatingButtonTop,
});
const dragState = ref<{
  originLeft: number;
  originTop: number;
  originX: number;
  originY: number;
  pointerId: number;
  moved: boolean;
  target: HTMLElement;
} | null>(null);
const suppressTriggerClick = ref(false);
const scrollContainer = ref<HTMLElement>();
const activeTab = ref<'appearance' | 'general' | 'layout' | 'shortcut'>(
  'appearance',
);
/**
 * 已经打开过的分类。
 *
 * 页签内容是异步组件，第一次切换时 chunk 还没到，Suspense 会先渲染 280px 占位，
 * 内容区高度随之塌缩再展开，看起来就是「第一次切页签抖一下」。除了在面板打开时
 * 预取 chunk，访问过的分类还要用 `force-mount` 常驻，来回切才不会再重新挂载。
 */
const visitedTabs = ref<Set<string>>(new Set(['appearance']));
/**
 * 异步分类未加载完时的占位高度。
 *
 * 占位如果比当前内容矮，切页签时内容区会先塌缩再展开（用户感知为「抖一下」）。
 * 切换前先量一次当前内容高度，让占位至少保持同样的高度，只会「撑高」不会「塌陷」。
 */
const fallbackMinHeight = ref(SETTINGS_FALLBACK_MIN_HEIGHT);
const tabs = computed(() => [
  {
    component: AppearanceSettings,
    icon: 'lucide:palette',
    label: $t('preferences.category.appearance'),
    value: 'appearance',
  },
  {
    component: LayoutPreferences,
    icon: 'lucide:layout-panel-left',
    label: $t('preferences.category.layout'),
    value: 'layout',
  },
  {
    component: ShortcutSettings,
    icon: 'lucide:command',
    label: $t('preferences.category.shortcut'),
    value: 'shortcut',
  },
  {
    component: GeneralSettings,
    icon: 'lucide:settings-2',
    label: $t('preferences.category.general'),
    value: 'general',
  },
]);

const floatingButtonStyle = computed(() => ({
  left: `${floatingButtonPosition.value.left}px`,
  top: `${floatingButtonPosition.value.top}px`,
}));

const emit = defineEmits<{
  clearAndLogout: [];
}>();

const COPY_NOTIFICATION_DURATION = 8000;

async function handleCopyPreferences() {
  const copied = await settingStore.copyPreferences();
  const id = 'preferences-copy';
  if (copied) {
    notify($t('preferences.action.copySuccessMessage'), {
      duration: COPY_NOTIFICATION_DURATION,
      id,
    });
    return;
  }
  notify($t('preferences.action.copyFailedMessage'), {
    duration: COPY_NOTIFICATION_DURATION,
    id,
  });
}

async function handleClearAndLogout() {
  settingStore.resetPreferences();
  tabbarStore.clearTabs();
  await nextTick();
  await clearApplicationStorage();
  open.value = false;
  emit('clearAndLogout');
}

function handleKeydown(event: KeyboardEvent) {
  if (!settingStore.preferences.shortcutKeys.enable) return;

  if (
    settingStore.preferences.shortcutKeys.globalPreferences &&
    (event.metaKey || event.ctrlKey) &&
    event.key === ','
  ) {
    event.preventDefault();
    open.value = !open.value;
    return;
  }

  if (
    settingStore.preferences.shortcutKeys.globalEscape &&
    event.key === 'Escape'
  ) {
    // 面板里还会弹出确认框（如「清空偏好并退出登录」）：那一层自己处理 Esc，
    // 这里若继续关面板，用户按一次 Esc 会连确认框和整块设置面板一起关掉。
    if (isNestedOverlayEscapeOwner(event.target)) return;
    open.value = false;
  }
}

/** 面板内嵌的浮层选择器；不含面板自身的 sheet，否则 Esc 永远关不掉面板。 */
const NESTED_OVERLAY_SELECTOR = [
  '[role="alertdialog"][data-state="open"]',
  '[data-slot="dialog-content"][data-state="open"]',
  '.n-modal',
  '.n-drawer',
  '.ant-modal-root',
  '.el-overlay.is-message-box',
  '.t-dialog__ctx',
].join(',');

/** 判断 Esc 是否发生在面板内的嵌套浮层里（这些浮层优先消费 Esc）。 */
function isNestedOverlayEscapeOwner(origin: EventTarget | null): boolean {
  if (typeof Element === 'undefined') return false;
  if (!(origin instanceof Element)) return false;
  return Boolean(origin.closest(NESTED_OVERLAY_SELECTOR));
}

function clampFloatingButtonTop(top: number) {
  const viewportHeight = globalThis.innerHeight || 800;
  return Math.min(
    Math.max(FLOATING_BUTTON_VIEWPORT_GAP, top),
    Math.max(
      FLOATING_BUTTON_VIEWPORT_GAP,
      viewportHeight -
        FLOATING_BUTTON_FALLBACK_SIZE -
        FLOATING_BUTTON_VIEWPORT_GAP,
    ),
  );
}

function getFloatingButtonMaxLeft() {
  return Math.max(
    0,
    (globalThis.innerWidth || 1024) - FLOATING_BUTTON_FALLBACK_SIZE,
  );
}

function clampFloatingButtonLeft(left: number) {
  return Math.min(Math.max(0, left), getFloatingButtonMaxLeft());
}

function syncFloatingButtonToEdge() {
  floatingButtonPosition.value.left =
    floatingButtonPosition.value.side === 'left'
      ? 0
      : getFloatingButtonMaxLeft();
  floatingButtonPosition.value.top = clampFloatingButtonTop(
    floatingButtonPosition.value.top,
  );
}

function persistFloatingButtonPosition() {
  localStg.set(storageLocalKeys.preferencesFloatingButtonPosition, {
    side: floatingButtonPosition.value.side,
    top: Math.round(floatingButtonPosition.value.top),
  });
}

function handleFloatingButtonPointerdown(event: PointerEvent) {
  if (event.button !== 0) return;
  const target = event.currentTarget;
  if (!(target instanceof HTMLElement)) return;
  const rect = target.getBoundingClientRect();
  dragState.value = {
    originLeft: rect.left,
    originTop: floatingButtonPosition.value.top,
    originX: event.clientX,
    originY: event.clientY,
    pointerId: event.pointerId,
    moved: false,
    target,
  };
  target.setPointerCapture(event.pointerId);
}

function handleFloatingButtonPointermove(event: PointerEvent) {
  const state = dragState.value;
  if (!state || state.pointerId !== event.pointerId) return;

  const deltaX = event.clientX - state.originX;
  const deltaY = event.clientY - state.originY;
  if (!state.moved && Math.hypot(deltaX, deltaY) < 4) return;

  state.moved = true;
  suppressTriggerClick.value = true;
  event.preventDefault();
  floatingButtonPosition.value.left = clampFloatingButtonLeft(
    state.originLeft + deltaX,
  );
  floatingButtonPosition.value.top = clampFloatingButtonTop(
    state.originTop + deltaY,
  );
}

function handleFloatingButtonPointerup(event: PointerEvent) {
  const state = dragState.value;
  if (!state || state.pointerId !== event.pointerId) return;

  if (state.moved) {
    floatingButtonPosition.value.side =
      floatingButtonPosition.value.left + FLOATING_BUTTON_FALLBACK_SIZE / 2 <
      (globalThis.innerWidth || 1024) / 2
        ? 'left'
        : 'right';
    syncFloatingButtonToEdge();
    persistFloatingButtonPosition();
    globalThis.setTimeout(() => {
      suppressTriggerClick.value = false;
    }, 0);
  }
  if (state.target.hasPointerCapture(event.pointerId)) {
    state.target.releasePointerCapture(event.pointerId);
  }
  dragState.value = null;
}

function handleFloatingButtonClick(event: MouseEvent) {
  if (!suppressTriggerClick.value) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  suppressTriggerClick.value = false;
}

useEventListener(globalThis, 'pointermove', handleFloatingButtonPointermove, {
  passive: false,
});
useEventListener(globalThis, 'pointerup', handleFloatingButtonPointerup);
useEventListener(globalThis, 'pointercancel', handleFloatingButtonPointerup);
useEventListener(globalThis, 'resize', () => {
  syncFloatingButtonToEdge();
  persistFloatingButtonPosition();
});

void nextTick(syncFloatingButtonToEdge);

function handleActiveTabChange(value: string | number) {
  fallbackMinHeight.value = Math.max(
    SETTINGS_FALLBACK_MIN_HEIGHT,
    scrollContainer.value?.scrollHeight ?? 0,
  );
  activeTab.value = String(value) as typeof activeTab.value;
}

/** 切换分类时回到内容顶部，避免沿用上一分类的滚动位置。 */
watch(activeTab, async (value) => {
  visitedTabs.value.add(value);
  await nextTick();
  if (scrollContainer.value) scrollContainer.value.scrollTop = 0;
});

/*
 * 面板打开时预取三个异步分类的 chunk：用户从「外观」切到其它页签通常会隔几百毫秒，
 * 预取完成后首次切换只剩一次微任务，占位只出现一帧，几乎不可见。
 */
watch(open, (value) => {
  if (!value) return;
  void Promise.all([
    loadLayoutPreferences(),
    loadShortcutSettings(),
    loadGeneralSettings(),
  ]);
});

useEventListener(globalThis, 'keydown', handleKeydown);
</script>

<template>
  <Sheet v-model:open="open">
    <SheetTrigger v-if="props.showFloatingTrigger" as-child>
      <Button
        :aria-label="$t('preferences.open')"
        :style="floatingButtonStyle"
        :class="[
          dragState?.moved
            ? 'rounded-md'
            : floatingButtonPosition.side === 'right'
              ? 'rounded-l-md rounded-r-none'
              : 'rounded-l-none rounded-r-md',
          dragState?.moved
            ? 'transition-none'
            : 'transition-[box-shadow,left,top] duration-200',
          'group fixed z-40 cursor-grab touch-none shadow-lg hover:shadow-xl active:cursor-grabbing',
        ]"
        size="icon-lg"
        @click.capture="handleFloatingButtonClick"
        @pointerdown="handleFloatingButtonPointerdown"
      >
        <QinIcon
          class="size-4 transition-transform duration-300 group-hover:rotate-90"
          icon="lucide:settings"
        />
      </Button>
    </SheetTrigger>

    <SheetContent
      class="w-[92vw] gap-0 p-0 sm:max-w-sm"
      :close-label="$t('common.close')"
    >
      <SheetHeader class="border-border border-b px-5 py-4 pr-32 text-left">
        <SheetTitle class="text-base">
          {{ $t('preferences.title') }}
        </SheetTitle>
        <SheetDescription class="text-xs">
          {{ $t('preferences.description') }}
        </SheetDescription>
        <div class="absolute top-3 right-12 flex items-center gap-1">
          <Button
            :aria-label="$t('preferences.action.reset')"
            class="group/reset relative"
            size="icon-sm"
            variant="ghost"
            @click="settingStore.resetPreferences"
          >
            <QinIcon
              class="transition-transform duration-300 group-hover/reset:-rotate-90"
              icon="lucide:rotate-ccw"
            />
            <span
              v-if="settingStore.hasChanged"
              class="bg-primary absolute top-1 right-1 size-1.5 rounded-full"
            />
          </Button>
          <Button
            :aria-label="
              preferences.app.enableStickyPreferencesNavigationBar
                ? $t('preferences.action.unpin')
                : $t('preferences.action.pin')
            "
            class="group/pin"
            size="icon-sm"
            variant="ghost"
            @click="
              preferences.app.enableStickyPreferencesNavigationBar =
                !preferences.app.enableStickyPreferencesNavigationBar
            "
          >
            <QinMorphIcon
              class="transition-transform duration-200 group-hover/pin:-rotate-12"
              :icon="
                preferences.app.enableStickyPreferencesNavigationBar
                  ? Pin
                  : PinOff
              "
            />
          </Button>
        </div>
      </SheetHeader>

      <div
        ref="scrollContainer"
        class="min-h-0 flex-1 overflow-y-auto"
        data-slot="preferences-scroll-area"
      >
        <Tabs
          :model-value="activeTab"
          class="gap-0"
          @update:model-value="handleActiveTabChange"
        >
          <div
            :class="{
              'sticky top-0 z-10':
                preferences.app.enableStickyPreferencesNavigationBar,
            }"
            class="bg-background/95 py-3 backdrop-blur"
            data-slot="preferences-tabs-header"
          >
            <TabsList class="grid h-9 w-full grid-cols-4 border-b-0">
              <TabsTrigger
                v-for="tab in tabs"
                :key="tab.value"
                :value="tab.value"
                class="gap-1.5 px-1 text-xs"
              >
                <QinIcon :icon="tab.icon" class="size-3.5" />
                {{ tab.label }}
              </TabsTrigger>
            </TabsList>
          </div>

          <div class="px-4">
            <TabsContent
              v-for="tab in tabs"
              :key="tab.value"
              :value="tab.value"
              :force-mount="visitedTabs.has(tab.value)"
              class="m-0 data-[state=inactive]:hidden"
            >
              <div class="preference-tab-content">
                <Suspense>
                  <component :is="tab.component" />
                  <template #fallback>
                    <div
                      :style="{
                        minHeight: `${fallbackMinHeight}px`,
                      }"
                    />
                  </template>
                </Suspense>
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </div>

      <div class="border-border space-y-2 border-t p-4">
        <Button
          v-if="preferences.app.enableCopyPreferences"
          class="w-full"
          :disabled="!settingStore.hasChanged"
          variant="outline"
          @click="handleCopyPreferences"
        >
          <QinIcon icon="lucide:copy" />
          {{ $t('preferences.action.copy') }}
        </Button>
        <AlertDialog>
          <AlertDialogTrigger as-child>
            <Button class="w-full" variant="destructive">
              <QinIcon icon="lucide:log-out" />
              {{ $t('preferences.action.clear') }}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {{ $t('preferences.action.clearTitle') }}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {{ $t('preferences.action.clearDescription') }}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{{ $t('common.cancel') }}</AlertDialogCancel>
              <AlertDialogAction
                class="bg-destructive hover:bg-destructive/90 text-white"
                @click="handleClearAndLogout"
              >
                {{ $t('preferences.action.clearConfirm') }}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </SheetContent>
  </Sheet>
</template>

<style scoped>
.preference-tab-content {
  animation: preference-tab-enter 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

@keyframes preference-tab-enter {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .preference-tab-content {
    animation: none;
  }
}
</style>
