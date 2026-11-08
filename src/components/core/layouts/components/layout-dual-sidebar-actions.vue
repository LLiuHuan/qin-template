<script setup lang="ts">
import { ChevronsLeft, ChevronsRight, Pin, PinOff } from 'lucide';

import { QinMorphIcon } from '@/components/core/base';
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
    class="bg-sidebar-accent/70 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground mr-auto size-6 rounded-sm"
    size="icon"
    variant="ghost"
    @click="emit('toggleCollapse')"
  >
    <QinMorphIcon
      class="size-4"
      :icon="collapsed ? ChevronsRight : ChevronsLeft"
    />
  </Button>
  <Button
    v-if="showFixed && !collapsed"
    :aria-label="fixed ? $t('layout.unpinSubmenu') : $t('layout.pinSubmenu')"
    class="bg-sidebar-accent/70 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground size-6 rounded-sm"
    size="icon"
    variant="ghost"
    @click="emit('toggleFixed')"
  >
    <QinMorphIcon class="size-3.5" :icon="fixed ? Pin : PinOff" />
  </Button>
</template>
