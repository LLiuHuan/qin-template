<script setup lang="ts">
import { computed, ref } from 'vue';

import type {
  WidgetKey,
  WidgetUserMenuKey,
} from '@/utils/preference/widget-layout';
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { $t } from '@/locales';
import {
  WIDGET_USER_MENU_KEYS,
  normalizeWidgetOrder,
  normalizeWidgetUserMenu,
} from '@/utils/preference/widget-layout';

defineOptions({ name: 'WidgetOrderList' });

const props = defineProps<{
  order: string[];
  userMenu: string[];
}>();

const emit = defineEmits<{
  'update:order': [value: string[]];
  'update:userMenu': [value: string[]];
}>();

/** 面板宽度有限，双选按钮统一使用紧凑样式。 */
const placementItemClass =
  'text-muted-foreground hover:bg-accent-hover hover:text-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:border-primary h-6 min-w-9 rounded-sm px-1.5 text-xs shadow-none transition-colors duration-200 ease-out';

const widgetLabels = computed<Record<WidgetKey, string>>(() => ({
  fullscreen: $t('setting.fullScreenButton'),
  globalSearch: $t('setting.globalSearch'),
  languageToggle: $t('setting.languageButton'),
  notification: $t('setting.notificationButton'),
  preferences: $t('setting.preferencesEntry'),
  refresh: $t('setting.refreshButton'),
  themeToggle: $t('setting.themeButton'),
  timezone: $t('setting.timezoneButton'),
}));

/** 展示顺序始终是规范化结果：旧快照缺失的部件会自动补到末尾。 */
const orderedKeys = computed(() => normalizeWidgetOrder(props.order));
const userMenuKeys = computed(() => normalizeWidgetUserMenu(props.userMenu));

const draggingKey = ref<WidgetKey | null>(null);
const dragOverKey = ref<WidgetKey | null>(null);

function isTransferable(key: WidgetKey): key is WidgetUserMenuKey {
  return WIDGET_USER_MENU_KEYS.some((item) => item === key);
}

function isInUserMenu(key: WidgetKey): boolean {
  return userMenuKeys.value.some((item) => item === key);
}

function emitOrder(keys: WidgetKey[]): void {
  emit('update:order', [...keys]);
}

/** 把部件从 from 移到 to，越界时静默忽略。 */
function moveWidget(from: number, to: number): void {
  const next = [...orderedKeys.value];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return;
  const [moved] = next.splice(from, 1);
  if (!moved) return;
  next.splice(to, 0, moved);
  emitOrder(next);
}

function moveUp(index: number): void {
  moveWidget(index, index - 1);
}

function moveDown(index: number): void {
  moveWidget(index, index + 1);
}

/** 位置双选：顶栏放入 userMenu 之外，用户菜单加入 userMenu。 */
function handlePlacement(key: WidgetKey, value: unknown): void {
  if (!isTransferable(key)) return;
  // ToggleGroup 是单选：再次点击已选中的选项会 emit undefined。
  // 这不是「切到另一侧」，必须当成无操作，否则部件会被静默移回顶栏。
  if (value !== 'header' && value !== 'userMenu') return;
  const toUserMenu = value === 'userMenu';
  if (toUserMenu === isInUserMenu(key)) return;
  const current = userMenuKeys.value;
  emit(
    'update:userMenu',
    toUserMenu ? [...current, key] : current.filter((item) => item !== key),
  );
}

function handleDragStart(event: DragEvent, key: WidgetKey): void {
  draggingKey.value = key;
  dragOverKey.value = null;
  if (!event.dataTransfer) return;
  event.dataTransfer.effectAllowed = 'move';
  // Firefox 必须写入数据才会真正开始拖拽。
  event.dataTransfer.setData('text/plain', key);
}

function handleDragOver(event: DragEvent, key: WidgetKey): void {
  if (!draggingKey.value) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  dragOverKey.value = key;
}

function handleDragLeave(key: WidgetKey): void {
  if (dragOverKey.value === key) dragOverKey.value = null;
}

function handleDrop(event: DragEvent, target: WidgetKey): void {
  if (!draggingKey.value) return;
  event.preventDefault();
  moveWidget(
    orderedKeys.value.indexOf(draggingKey.value),
    orderedKeys.value.indexOf(target),
  );
  resetDrag();
}

function resetDrag(): void {
  draggingKey.value = null;
  dragOverKey.value = null;
}
</script>

<template>
  <div class="space-y-1" role="list">
    <div
      v-for="(key, index) in orderedKeys"
      :key="key"
      :class="[
        draggingKey === key ? 'opacity-60' : '',
        dragOverKey === key && draggingKey !== key
          ? 'border-primary/50 bg-primary/5'
          : 'border-transparent',
      ]"
      class="hover:bg-accent-hover/55 flex h-9 items-center gap-1.5 rounded-md border px-2 py-2 transition-colors duration-200"
      role="listitem"
      @dragover="handleDragOver($event, key)"
      @dragleave="handleDragLeave(key)"
      @drop="handleDrop($event, key)"
    >
      <span
        :title="$t('setting.widgetDragHandle')"
        aria-hidden="true"
        class="text-muted-foreground cursor-grab active:cursor-grabbing"
        draggable="true"
        @dragend="resetDrag"
        @dragstart="handleDragStart($event, key)"
      >
        <QinIcon class="size-4" icon="lucide:grip-vertical" />
      </span>
      <span class="min-w-0 flex-1 truncate text-sm">{{
        widgetLabels[key]
      }}</span>
      <div class="flex shrink-0 items-center">
        <Button
          :aria-label="$t('setting.widgetMoveUp')"
          :disabled="index === 0"
          class="size-6"
          size="icon"
          variant="ghost"
          @click="moveUp(index)"
        >
          <QinIcon class="size-3.5" icon="lucide:chevron-up" />
        </Button>
        <Button
          :aria-label="$t('setting.widgetMoveDown')"
          :disabled="index === orderedKeys.length - 1"
          class="size-6"
          size="icon"
          variant="ghost"
          @click="moveDown(index)"
        >
          <QinIcon class="size-3.5" icon="lucide:chevron-down" />
        </Button>
      </div>
      <ToggleGroup
        v-if="isTransferable(key)"
        :model-value="isInUserMenu(key) ? 'userMenu' : 'header'"
        :spacing="2"
        class="shrink-0 gap-1"
        size="sm"
        type="single"
        variant="outline"
        @update:model-value="handlePlacement(key, $event)"
      >
        <ToggleGroupItem :class="placementItemClass" value="header">
          {{ $t('setting.widgetInHeader') }}
        </ToggleGroupItem>
        <ToggleGroupItem :class="placementItemClass" value="userMenu">
          {{ $t('setting.widgetInUserMenu') }}
        </ToggleGroupItem>
      </ToggleGroup>
      <span v-else class="text-muted-foreground shrink-0 text-xs">
        {{ $t('setting.widgetHeaderOnly') }}
      </span>
    </div>
  </div>
</template>
