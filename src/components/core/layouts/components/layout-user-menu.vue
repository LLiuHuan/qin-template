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
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

defineOptions({ name: 'LayoutUserMenu' });

const props = withDefaults(
  defineProps<{
    account?: string;
    avatar?: string;
    description?: string;
    email?: string;
    lockShortcut?: string;
    logoutShortcut?: string;
    name: string;
    showLock?: boolean;
  }>(),
  {
    account: undefined,
    avatar: undefined,
    description: undefined,
    email: undefined,
    lockShortcut: undefined,
    logoutShortcut: undefined,
    showLock: true,
  },
);

const emit = defineEmits<{ lock: []; logout: []; profile: [] }>();
/** Array.from 可以正确读取 Emoji 等超出 BMP 的首个 Unicode 字符。 */
const fallback = computed(() => Array.from(props.name.trim())[0] || 'U');
/** 身份副标题优先使用后端邮箱，无邮箱时回退到实际登录账号。 */
const identity = computed(
  () =>
    props.email?.trim() ||
    props.account?.trim() ||
    props.description?.trim() ||
    '',
);
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger
      class="mr-5 ml-1 size-8.5 cursor-pointer rounded-full outline-none max-sm:mr-0 max-sm:ml-0 max-sm:size-8"
      :aria-label="$t('user.menu', { name })"
    >
      <Avatar class="size-full">
        <AvatarImage v-if="avatar" :alt="name" :src="avatar" />
        <AvatarFallback
          class="bg-primary/12 text-primary-text text-xs font-semibold"
        >
          {{ fallback }}
        </AvatarFallback>
      </Avatar>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="end"
      :side-offset="10"
      class="w-60 rounded-lg px-4 py-1.25"
    >
      <DropdownMenuLabel
        class="flex items-center gap-0 px-0 pt-3 pb-1 font-normal"
      >
        <Avatar class="mr-3 size-10">
          <AvatarImage v-if="avatar" :alt="name" :src="avatar" />
          <AvatarFallback
            class="bg-primary/12 text-primary-text text-sm font-semibold"
          >
            {{ fallback }}
          </AvatarFallback>
        </Avatar>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm font-semibold">{{ name }}</span>
          <span
            v-if="identity"
            class="text-muted-foreground mt-1 block truncate text-xs"
            :title="identity"
          >
            {{ identity }}
          </span>
        </span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator class="mx-0 mt-3 mb-3" />
      <slot name="widgets" />
      <DropdownMenuSeparator v-if="$slots.widgets" class="mx-0 mb-3" />
      <DropdownMenuItem
        class="mb-3 rounded-md px-2 py-2 last:mb-0"
        @select="emit('profile')"
      >
        <QinIcon class="mr-0.5 size-4" icon="lucide:user-round" />
        {{ $t('user.profile') }}
      </DropdownMenuItem>
      <DropdownMenuItem
        v-if="showLock"
        :aria-keyshortcuts="lockShortcut ? 'Alt+L' : undefined"
        class="mb-3 rounded-md px-2 py-2 last:mb-0"
        @select="emit('lock')"
      >
        <QinIcon class="mr-0.5 size-4" icon="lucide:lock" />
        {{ $t('header.lockScreen') }}
        <DropdownMenuShortcut v-if="lockShortcut">
          {{ lockShortcut }}
        </DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuSeparator v-if="showLock" class="mx-0 my-2" />
      <DropdownMenuItem
        :aria-keyshortcuts="logoutShortcut ? 'Alt+Q' : undefined"
        variant="destructive"
        @select="emit('logout')"
      >
        <QinIcon class="size-4" icon="lucide:log-out" />
        {{ $t('user.logout') }}
        <DropdownMenuShortcut v-if="logoutShortcut">
          {{ logoutShortcut }}
        </DropdownMenuShortcut>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
