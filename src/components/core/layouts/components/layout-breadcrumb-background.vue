<script setup lang="ts">
import { QinIcon } from '@/components/core/base';

defineOptions({ name: 'LayoutBreadcrumbBackground' });

interface BackgroundBreadcrumbItem {
  ellipsis?: boolean;
  icon?: string;
  path: string;
  title: string;
}

const props = defineProps<{
  items: BackgroundBreadcrumbItem[];
  showIcon?: boolean;
}>();

const emit = defineEmits<{
  select: [item: BackgroundBreadcrumbItem];
}>();

/** 当前层级和折叠占位仅用于展示，不触发重复导航。 */
function handleSelect(item: BackgroundBreadcrumbItem, index: number) {
  if (item.ellipsis || index === props.items.length - 1) return;
  emit('select', item);
}
</script>

<template>
  <nav :aria-label="$t('breadcrumb.label')" class="hidden min-w-0 lg:block">
    <ol class="background-breadcrumb flex min-w-0 flex-nowrap items-center">
      <TransitionGroup name="breadcrumb-transition">
        <li
          v-for="(item, index) in items"
          :key="`${item.path}-${item.title}-${index}`"
          class="min-w-0 shrink"
        >
          <button
            :aria-current="index === items.length - 1 ? 'page' : undefined"
            :class="{
              'is-current': index === items.length - 1,
              'is-ellipsis': item.ellipsis,
            }"
            :disabled="item.ellipsis || index === items.length - 1"
            type="button"
            @click="handleSelect(item, index)"
          >
            <span>
              <QinIcon
                v-if="showIcon && item.icon"
                class="size-4 shrink-0"
                :icon="item.icon"
              />
              <span class="max-w-36 truncate">
                {{ item.ellipsis ? '…' : item.title }}
              </span>
            </span>
          </button>
        </li>
      </TransitionGroup>
    </ol>
  </nav>
</template>

<style scoped>
.background-breadcrumb li {
  height: 28px;
}

.background-breadcrumb button {
  position: relative;
  display: flex;
  height: 28px;
  align-items: center;
  margin-right: 36px;
  padding: 0 8px 0 5px;
  color: var(--header-muted-foreground);
  font-size: 13px;
  background: var(--header-accent);
  transition:
    color 200ms ease,
    background-color 200ms ease;
}

.background-breadcrumb button:not(:disabled) {
  cursor: pointer;
}

.background-breadcrumb button > span {
  position: relative;
  z-index: 1;
  display: flex;
  min-width: 0;
  height: 100%;
  align-items: center;
  gap: 4px;
  margin-left: -12px;
}

.background-breadcrumb li:first-child button {
  padding-left: 15px;
  border-radius: 4px 0 0 4px;
}

.background-breadcrumb li:first-child button > span {
  margin-left: -4px;
}

.background-breadcrumb li:last-child button {
  padding-right: 15px;
  color: var(--header-foreground);
  font-weight: 500;
  border-radius: 0 4px 4px 0;
}

.background-breadcrumb button::before,
.background-breadcrumb button::after {
  position: absolute;
  top: 0;
  width: 0;
  height: 0;
  border: 14px solid var(--header-accent);
  content: '';
  transition: border-color 200ms ease;
}

.background-breadcrumb button::before {
  left: -28px;
  z-index: 1;
  border-left-color: transparent;
}

.background-breadcrumb button::after {
  left: 100%;
  border-color: transparent;
  border-left-color: var(--header-accent);
}

.background-breadcrumb li:first-child button::before,
.background-breadcrumb li:last-child button::after {
  border: 0;
}

.background-breadcrumb li:not(:last-child) button:not(:disabled):hover {
  color: var(--header-foreground);
  background: color-mix(in oklab, var(--header-accent) 82%, var(--primary));
}

.background-breadcrumb li:not(:last-child) button:not(:disabled):hover::before {
  border-color: color-mix(in oklab, var(--header-accent) 82%, var(--primary));
  border-left-color: transparent;
}

.background-breadcrumb li:not(:last-child) button:not(:disabled):hover::after {
  border-left-color: color-mix(
    in oklab,
    var(--header-accent) 82%,
    var(--primary)
  );
}

.breadcrumb-transition-enter-active {
  transition:
    transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.breadcrumb-transition-leave-active {
  display: none;
}

/*
 * 只做水平位移，不加 skewX：斜切会把相邻两个文字块的高低错开 1~2px，
 * 切换页面时看起来像文字向上跳了一下。位移方向与胶囊箭头一致即可。
 */
.breadcrumb-transition-enter-from {
  opacity: 0;
  transform: translateX(16px);
}
</style>
