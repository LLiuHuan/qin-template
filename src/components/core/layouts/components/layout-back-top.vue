<script setup lang="ts">
import { QinSlingButton } from '@/components/core/base';

defineOptions({ name: 'LayoutBackTop' });

const props = withDefaults(defineProps<{ visible?: boolean }>(), {
  visible: false,
});
const emit = defineEmits<{ click: [] }>();
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="scale-75 opacity-0"
    leave-active-class="transition duration-150 ease-in"
    leave-to-class="scale-75 opacity-0"
  >
    <div
      v-if="props.visible"
      class="fixed right-5 bottom-5 z-40 origin-bottom-right"
    >
      <QinSlingButton
        :label="$t('layout.backTop')"
        :hint="$t('layout.backTopHint')"
        @trigger="emit('click')"
      />
    </div>
  </Transition>
</template>
