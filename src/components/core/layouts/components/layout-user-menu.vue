<script setup lang="ts">
import { computed } from 'vue';

import { QinIcon } from '@/components/core/base';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

defineOptions({ name: 'LayoutUserMenu' });

const props = withDefaults(
  defineProps<{
    avatar?: string;
    description?: string;
    name: string;
  }>(),
  { avatar: undefined, description: undefined },
);

const emit = defineEmits<{ logout: [] }>();
const fallback = computed(() => props.name.trim().slice(0, 1) || 'U');
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger
      class="focus-visible:ring-ring ml-1 rounded-full outline-none focus-visible:ring-2"
      :aria-label="$t('user.menu', { name })"
    >
      <Avatar class="size-8">
        <AvatarImage v-if="avatar" :alt="name" :src="avatar" />
        <AvatarFallback
          class="bg-primary/12 text-primary text-xs font-semibold"
        >
          {{ fallback }}
        </AvatarFallback>
      </Avatar>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-52">
      <DropdownMenuLabel class="font-normal">
        <span class="block truncate text-sm font-medium">{{ name }}</span>
        <span
          v-if="description"
          class="text-muted-foreground mt-0.5 block truncate text-xs"
        >
          {{ description }}
        </span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        class="text-destructive focus:text-destructive"
        @select="emit('logout')"
      >
        <QinIcon class="mr-2 size-4" icon="lucide:log-out" />
        {{ $t('user.logout') }}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
