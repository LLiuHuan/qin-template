<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import { QinAvatar } from '../qin-avatar';

interface Props {
  /**
   * @zh_CN 是否收起文本
   */
  collapsed?: boolean;
  /**
   * @zh_CN Logo 图片适应方式
   */
  fit?: 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
  /**
   * @zh_CN Logo 跳转地址
   */
  href?: string;
  /**
   * @zh_CN Logo 图片大小
   */
  logoSize?: number;
  /**
   * @zh_CN Logo 图标
   */
  src?: string;
  /**
   * @zh_CN 暗色主题 Logo 图标 (可选，若不设置则使用 src)
   */
  srcDark?: string;
  /**
   * @zh_CN Logo 文本
   */
  text?: string;
  /**
   * @zh_CN Logo 主题
   */
  theme?: string;
}

defineOptions({ name: 'QinLogo' });

const props = withDefaults(defineProps<Props>(), {
  collapsed: false,
  href: '/',
  logoSize: 32,
  src: '',
  srcDark: '',
  theme: 'light',
  fit: 'cover',
});

/**
 * @zh_CN 根据主题选择合适的 logo 图标
 */
const logoSrc = computed(() => {
  // 如果是暗色主题且提供了 srcDark，则使用暗色主题的 logo
  if (props.theme === 'dark' && props.srcDark) {
    return props.srcDark;
  }
  // 否则使用默认的 src
  return props.src;
});

/** 未配置应用名称时仍提供稳定的 Logo 文本和无障碍说明。 */
const logoText = computed(() => props.text?.trim() || 'Qin Admin');
</script>

<template>
  <div :class="theme" class="flex h-full items-center text-lg">
    <RouterLink
      :class="[$attrs.class, collapsed ? 'justify-center px-0' : 'gap-2 px-0']"
      :to="href ?? '/'"
      class="flex h-full items-center overflow-hidden text-lg leading-normal transition-all duration-300"
    >
      <QinAvatar
        v-if="logoSrc"
        :alt="logoText"
        :src="logoSrc"
        :size="logoSize"
        :fit="fit"
        class="relative rounded-none bg-transparent"
      />
      <span
        v-else
        :style="{ height: `${logoSize}px`, width: `${logoSize}px` }"
        class="bg-primary text-primary-foreground grid shrink-0 place-items-center rounded-lg text-sm font-bold shadow-sm"
      >
        {{ logoText.slice(0, 1).toUpperCase() }}
      </span>
      <template v-if="!collapsed">
        <slot name="text">
          <span
            class="text-sidebar-foreground truncate font-semibold text-nowrap"
          >
            {{ logoText }}
          </span>
        </slot>
      </template>
    </RouterLink>
  </div>
</template>
