<script setup lang="ts">
import { computed } from 'vue';
import { useWindowSize } from '@vueuse/core';
import { useRoute, useRouter } from 'vue-router';

import type { RouteLocationMatched } from 'vue-router';
import { QinIcon } from '@/components/core/base';
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { $t, $te } from '@/locales';
import { resolveBreadcrumbMatches } from '../hooks/use-breadcrumb-routes';
import LayoutBreadcrumbBackground from './layout-breadcrumb-background.vue';

defineOptions({ name: 'LayoutBreadcrumb' });

interface BreadcrumbCrumb {
  ellipsis?: boolean;
  icon?: string;
  path: string;
  title: string;
}

const props = withDefaults(
  defineProps<{
    /** 仅存在一个面包屑时隐藏。 */
    hideOnlyOne?: boolean;
    /** 是否在首位显示首页。 */
    showHome?: boolean;
    /** 是否显示路由图标。 */
    showIcon?: boolean;
    /** 普通文本或带背景的胶囊风格。 */
    styleType?: 'background' | 'normal';
  }>(),
  {
    hideOnlyOne: false,
    showHome: false,
    showIcon: true,
    styleType: 'normal',
  },
);

const route = useRoute();
const router = useRouter();
const { width } = useWindowSize();

const breadcrumbs = computed(() => {
  const matched = resolveBreadcrumbMatches(route, (path) =>
    router.resolve({ path }),
  );
  const items = matched.filter(shouldShowRoute).map(createBreadcrumbItem);

  if (props.showHome && items[0]?.path !== '/') {
    items.unshift({
      icon: 'lucide:house',
      path: '/',
      title: $t('common.home'),
    });
  }

  return props.hideOnlyOne && items.length === 1 ? [] : items;
});
const visibleBreadcrumbs = computed<BreadcrumbCrumb[]>(() => {
  if (width.value >= 1200 || breadcrumbs.value.length <= 3) {
    return breadcrumbs.value;
  }

  return [
    breadcrumbs.value[0],
    { ellipsis: true, path: '__ellipsis__', title: $t('breadcrumb.middle') },
    ...breadcrumbs.value.slice(-2),
  ].filter((item): item is BreadcrumbCrumb => Boolean(item));
});

function shouldShowRoute(routeRecord: RouteLocationMatched) {
  return (
    Boolean(routeRecord.path) &&
    !routeRecord.meta.hideInBreadcrumb &&
    !routeRecord.meta.hideChildrenInMenu
  );
}

function createBreadcrumbItem(
  routeRecord: RouteLocationMatched,
): BreadcrumbCrumb {
  const rawTitle = String(routeRecord.meta.title ?? routeRecord.name ?? '');
  return {
    icon:
      typeof routeRecord.meta.icon === 'string'
        ? routeRecord.meta.icon
        : undefined,
    path: routeRecord.path || route.path,
    title: $te(rawTitle) ? $t(rawTitle) : rawTitle,
  };
}

function handleSelect(item: BreadcrumbCrumb) {
  if (item.ellipsis) return;
  void router.push(item.path);
}
</script>

<template>
  <LayoutBreadcrumbBackground
    v-if="breadcrumbs.length && styleType === 'background'"
    :items="visibleBreadcrumbs"
    :show-icon="showIcon"
    @select="handleSelect"
  />
  <Breadcrumb
    v-else-if="breadcrumbs.length"
    :aria-label="$t('breadcrumb.label')"
    class="hidden min-w-0 lg:block"
  >
    <BreadcrumbList class="min-w-0 flex-nowrap gap-0">
      <template
        v-for="(item, index) in visibleBreadcrumbs"
        :key="`${item.path}-${index}`"
      >
        <BreadcrumbSeparator
          v-if="index > 0"
          class="text-header-muted-foreground/50 mx-1.5 shrink-0"
        />
        <BreadcrumbItem
          :class="{
            'shrink-0':
              item.ellipsis ||
              index === 0 ||
              index === visibleBreadcrumbs.length - 1,
          }"
          class="min-w-0 gap-0"
        >
          <BreadcrumbEllipsis
            v-if="item.ellipsis"
            class="text-header-muted-foreground size-7"
          />
          <BreadcrumbLink
            v-else-if="index < visibleBreadcrumbs.length - 1"
            as="button"
            class="text-header-muted-foreground hover:text-header-foreground flex min-w-0 items-center gap-1.5 px-1 py-1"
            type="button"
            @click="handleSelect(item)"
          >
            <QinIcon
              v-if="showIcon && item.icon"
              class="size-4 shrink-0"
              :icon="item.icon"
            />
            <span class="max-w-36 truncate">{{ item.title }}</span>
          </BreadcrumbLink>
          <BreadcrumbPage
            v-else
            class="text-header-foreground flex min-w-0 items-center gap-1.5 px-1 py-1 font-medium"
          >
            <QinIcon
              v-if="showIcon && item.icon"
              class="text-header-muted-foreground size-4 shrink-0"
              :icon="item.icon"
            />
            <span class="max-w-44 truncate">{{ item.title }}</span>
          </BreadcrumbPage>
        </BreadcrumbItem>
      </template>
    </BreadcrumbList>
  </Breadcrumb>
</template>
