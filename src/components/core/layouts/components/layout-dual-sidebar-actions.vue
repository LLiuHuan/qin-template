<script setup lang="ts">
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';

defineOptions({ name: 'LayoutDualSidebarActions' });

defineProps<{
  collapsed: boolean;
  fixed: boolean;
  showCollapse: boolean;
  showFixed: boolean;
}>();

const emit = defineEmits<{ toggleCollapse: []; toggleFixed: [] }>();
</script>

<template>
  <Button
    v-if="fixed && showCollapse"
    :aria-label="
      collapsed ? $t('layout.expandSubmenu') : $t('layout.collapseSubmenu')
    "
    class="bg-muted text-foreground/60 hover:bg-accent-hover hover:text-foreground mr-auto size-6 rounded-sm focus-visible:border-transparent focus-visible:ring-0"
    size="icon"
    :title="
      collapsed ? $t('layout.expandSubmenu') : $t('layout.collapseSubmenu')
    "
    variant="ghost"
    @click="emit('toggleCollapse')"
  >
    <QinIcon
      class="size-4"
      :icon="collapsed ? 'lucide:chevrons-right' : 'lucide:chevrons-left'"
    />
  </Button>
  <Button
    v-if="showFixed && !collapsed"
    :aria-label="fixed ? $t('layout.unpinSubmenu') : $t('layout.pinSubmenu')"
    class="bg-muted text-foreground/60 hover:bg-accent-hover hover:text-foreground size-6 rounded-sm focus-visible:border-transparent focus-visible:ring-0"
    size="icon"
    :title="fixed ? $t('layout.unpinSubmenu') : $t('layout.pinSubmenu')"
    variant="ghost"
    @click="emit('toggleFixed')"
  >
    <QinIcon class="size-3.5" :icon="fixed ? 'lucide:pin' : 'lucide:pin-off'" />
  </Button>
</template>
