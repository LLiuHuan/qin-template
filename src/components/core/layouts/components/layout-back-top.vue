<script setup lang="ts">
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';

defineOptions({ name: 'LayoutBackTop' });

withDefaults(defineProps<{ visible?: boolean }>(), { visible: false });
const emit = defineEmits<{ click: [] }>();
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-y-2 opacity-0"
    leave-active-class="transition duration-150 ease-in"
    leave-to-class="translate-y-2 opacity-0"
  >
    <Button
      v-if="visible"
      :aria-label="$t('layout.backTop')"
      class="fixed right-5 bottom-5 z-40 rounded-full shadow-lg hover:shadow-xl"
      size="icon"
      :title="$t('layout.backTop')"
      @click="emit('click')"
    >
      <QinIcon class="size-4" icon="lucide:arrow-up" />
    </Button>
  </Transition>
</template>
