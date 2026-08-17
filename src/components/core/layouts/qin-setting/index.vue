<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useEventListener, useTimeoutFn } from '@vueuse/core';

import { QinIcon } from '@/components/core/base';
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
import { $t } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import { clearApplicationStorage } from '@/utils/storage';
import AppearanceSettings from './components/appearance-settings.vue';
import GeneralSettings from './components/general-settings.vue';
import LayoutPreferences from './components/layout-preferences.vue';
import ShortcutSettings from './components/shortcut-settings.vue';

defineOptions({ name: 'QinSetting' });

const settingStore = useSettingStore();
const tabbarStore = useTabbarStore();
const preferences = settingStore.preferences;
const open = ref(false);
const scrollContainer = ref<HTMLElement>();
const activeTab = ref<'appearance' | 'general' | 'layout' | 'shortcut'>(
  'appearance',
);
const copyState = ref<'failed' | 'idle' | 'success'>('idle');
const { start: startCopyReset } = useTimeoutFn(
  () => {
    copyState.value = 'idle';
  },
  2000,
  { immediate: false },
);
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

const emit = defineEmits<{
  clearAndLogout: [];
}>();

async function handleCopyPreferences() {
  copyState.value = (await settingStore.copyPreferences())
    ? 'success'
    : 'failed';

  startCopyReset();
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
    open.value = false;
  }
}

/** 切换分类时回到内容顶部，避免沿用上一分类的滚动位置。 */
watch(activeTab, async () => {
  await nextTick();
  if (scrollContainer.value) scrollContainer.value.scrollTop = 0;
});

useEventListener(globalThis, 'keydown', handleKeydown);
</script>

<template>
  <Sheet v-model:open="open">
    <SheetTrigger as-child>
      <Button
        :aria-label="$t('preferences.open')"
        class="group fixed right-0 bottom-24 z-40 rounded-l-md rounded-r-none shadow-lg transition-shadow duration-200 hover:shadow-xl"
        size="icon-lg"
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
      <SheetHeader class="border-border border-b px-5 py-4 pr-24 text-left">
        <SheetTitle class="text-base">
          {{ $t('preferences.title') }}
        </SheetTitle>
        <SheetDescription class="text-xs">
          {{ $t('preferences.description') }}
        </SheetDescription>
        <div class="absolute top-3.5 right-11 flex items-center gap-1">
          <Button
            :aria-label="$t('preferences.action.reset')"
            class="group/reset relative"
            size="icon-sm"
            :title="$t('preferences.action.reset')"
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
            <QinIcon
              class="transition-transform duration-200 group-hover/pin:-rotate-12"
              :icon="
                preferences.app.enableStickyPreferencesNavigationBar
                  ? 'lucide:pin'
                  : 'lucide:pin-off'
              "
            />
          </Button>
        </div>
      </SheetHeader>

      <Tabs v-model="activeTab" class="min-h-0 flex-1 gap-0">
        <div
          :class="{
            'sticky top-0 z-10':
              preferences.app.enableStickyPreferencesNavigationBar,
          }"
          class="border-border bg-background/95 border-b px-4 py-3 backdrop-blur"
        >
          <TabsList class="grid h-auto w-full grid-cols-4 rounded-md p-1">
            <TabsTrigger
              v-for="tab in tabs"
              :key="tab.value"
              :value="tab.value"
              class="hover:text-foreground h-8 gap-1.5 rounded-sm px-1 text-xs transition-[color,background-color,transform,box-shadow] duration-200 ease-out hover:scale-[1.02] active:scale-[0.98] data-[state=active]:shadow-sm"
            >
              <QinIcon :icon="tab.icon" class="size-3.5" />
              {{ tab.label }}
            </TabsTrigger>
          </TabsList>
        </div>

        <div ref="scrollContainer" class="min-h-0 flex-1 overflow-y-auto px-4">
          <TabsContent
            v-for="tab in tabs"
            :key="tab.value"
            :value="tab.value"
            class="m-0"
          >
            <div class="preference-tab-content">
              <component :is="tab.component" />
            </div>
          </TabsContent>
        </div>
      </Tabs>

      <div class="border-border space-y-2 border-t p-4">
        <Button
          v-if="preferences.app.enableCopyPreferences"
          class="w-full"
          :disabled="!settingStore.hasChanged"
          variant="outline"
          @click="handleCopyPreferences"
        >
          <QinIcon
            :icon="
              copyState === 'success'
                ? 'lucide:check'
                : copyState === 'failed'
                  ? 'lucide:circle-alert'
                  : 'lucide:copy'
            "
          />
          {{
            copyState === 'success'
              ? $t('preferences.action.copied')
              : copyState === 'failed'
                ? $t('preferences.action.copyFailed')
                : $t('preferences.action.copy')
          }}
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
                class="bg-destructive hover:bg-destructive/90 focus-visible:ring-destructive/20 text-white"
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
