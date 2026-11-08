<script setup lang="ts">
import { Pin, PinOff } from 'lucide';

import type { FrameworkTab } from '@/store/modules/tabbar';
import { QinIcon, QinMorphIcon } from '@/components/core/base';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';

defineOptions({ name: 'LayoutTabbarContextMenu' });

defineProps<{
  active: boolean;
  canCloseAll: boolean;
  canCloseLeft: boolean;
  canCloseOther: boolean;
  canCloseRight: boolean;
  tab: FrameworkTab;
}>();

const emit = defineEmits<{
  close: [];
  closeAll: [];
  closeLeft: [];
  closeOther: [];
  closeRight: [];
  refresh: [];
  toggleFixed: [];
}>();
</script>

<template>
  <ContextMenu>
    <!-- as-child 不增加页签 DOM 层级，Sortable 仍以原来的直接子节点拖拽。 -->
    <ContextMenuTrigger as-child>
      <slot />
    </ContextMenuTrigger>
    <ContextMenuContent class="w-44">
      <ContextMenuItem :disabled="tab.affix" @select="emit('toggleFixed')">
        <QinMorphIcon class="size-4" :icon="tab.fixed ? PinOff : Pin" />
        {{
          tab.affix
            ? $t('tabbar.fixed')
            : tab.fixed
              ? $t('tabbar.unpin')
              : $t('tabbar.pin')
        }}
      </ContextMenuItem>
      <ContextMenuItem :disabled="!active" @select="emit('refresh')">
        <QinIcon icon="lucide:rotate-cw" />
        {{ $t('tabbar.refresh') }}
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem :disabled="tab.fixed" @select="emit('close')">
        <QinIcon icon="lucide:x" />
        {{ $t('tabbar.closeCurrent') }}
      </ContextMenuItem>
      <ContextMenuItem :disabled="!canCloseLeft" @select="emit('closeLeft')">
        <QinIcon icon="lucide:arrow-left-to-line" />
        {{ $t('tabbar.closeLeft') }}
      </ContextMenuItem>
      <ContextMenuItem :disabled="!canCloseRight" @select="emit('closeRight')">
        <QinIcon icon="lucide:arrow-right-to-line" />
        {{ $t('tabbar.closeRight') }}
      </ContextMenuItem>
      <ContextMenuItem :disabled="!canCloseOther" @select="emit('closeOther')">
        <QinIcon icon="lucide:circle-x" />
        {{ $t('tabbar.closeOther') }}
      </ContextMenuItem>
      <ContextMenuItem :disabled="!canCloseAll" @select="emit('closeAll')">
        <QinIcon icon="lucide:trash-2" />
        {{ $t('tabbar.closeAll') }}
      </ContextMenuItem>
    </ContextMenuContent>
  </ContextMenu>
</template>
