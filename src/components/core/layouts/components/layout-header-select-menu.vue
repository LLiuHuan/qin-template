<script setup lang="ts">
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

defineOptions({ name: 'LayoutHeaderSelectMenu' });

defineProps<{
  /** 触发按钮与菜单标题。 */
  label: string;
  /** Iconify 图标名称。 */
  icon: string;
  /** 当前选中值。 */
  modelValue: string;
  /** 可选项。 */
  options: readonly { label: string; value: string }[];
}>();

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        :aria-label="label"
        class="text-header-muted-foreground hover:bg-header-accent hover:text-header-foreground dark:hover:bg-header-accent rounded-lg"
        size="icon"
        :title="label"
        variant="ghost"
      >
        <QinIcon class="size-[18px]" :icon="icon" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="min-w-44">
      <DropdownMenuLabel>{{ label }}</DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        v-for="option in options"
        :key="option.value"
        class="justify-between"
        @select="emit('update:modelValue', option.value)"
      >
        <span>{{ option.label }}</span>
        <QinIcon
          v-if="option.value === modelValue"
          class="text-primary size-4"
          icon="lucide:check"
        />
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
