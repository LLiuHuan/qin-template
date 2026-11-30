<script setup lang="ts">
import type { SwitchRootEmits, SwitchRootProps } from 'reka-ui';
import { SwitchRoot, SwitchThumb, useForwardPropsEmits } from 'reka-ui';

defineOptions({ name: 'QinSwitch', inheritAttrs: false });

const props = defineProps<SwitchRootProps>();
const emit = defineEmits<SwitchRootEmits>();
const forwarded = useForwardPropsEmits(props, emit);
</script>

<template>
  <!--
    过渡属性要显式列出 `scale`：Tailwind v4 的 scale-* 走独立的 scale 属性，
    只写 transition-[background-color,transform] 时按压反馈是瞬间跳变的。
  -->
  <SwitchRoot
    v-bind="{ ...$attrs, ...forwarded }"
    class="data-[state=checked]:bg-primary data-[state=checked]:hover:bg-primary-hover data-[state=unchecked]:bg-input data-[state=unchecked]:hover:bg-muted-foreground/35 relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent p-0.5 shadow-xs transition-[background-color,box-shadow,scale] duration-200 ease-out outline-none not-disabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
  >
    <!--
      滑块用带一点回弹的曲线，并在位移过程中轻微拉伸，
      这样状态切换看起来是「被推过去」而不是直接闪现到另一侧。
    -->
    <SwitchThumb
      class="bg-background pointer-events-none block size-4 rounded-full shadow-sm ring-0 transition-[translate,width] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] not-disabled:active:w-5 data-[state=checked]:translate-x-3.5 data-[state=checked]:not-disabled:active:-translate-x-2.5 data-[state=unchecked]:translate-x-0"
    />
  </SwitchRoot>
</template>
