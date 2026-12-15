<script lang="ts" setup>
import { computed } from 'vue';

import { FooterDefaults } from '@/utils/preference';
import { resolveIcpHref, resolveSafeHref } from './types';
import type { FooterCopyright } from './types';

defineOptions({ name: 'QinFooter' });

interface Props {
  /** 页脚高度。 */
  height?: number;
  /** 是否吸附在当前布局容器底部。 */
  fixed?: boolean;
  /** 结构化版权信息；提供时优先于 `text`，用于渲染公司链接与备案号。 */
  copyright?: FooterCopyright | null;
  /** 默认页脚文案，未提供版权信息时回退显示；留空则页脚不显示文字。 */
  text?: string;
}

const props = withDefaults(defineProps<Props>(), {
  copyright: null,
  height: FooterDefaults.height,
  fixed: FooterDefaults.fixed,
  text: '',
});

/** 备案号未配置链接时指向工信部备案查询首页，避免渲染成死链。 */
const icpHref = computed(() => resolveIcpHref(props.copyright?.icpLink));
/** 主体链接只接受 http(s)，其它协议按纯文本渲染。 */
const companyHref = computed(() =>
  resolveSafeHref(props.copyright?.companySiteLink),
);
</script>

<template>
  <!-- 页脚区域：fixed=true 时吸附在当前布局容器底部。 -->
  <footer
    :class="{ 'sticky bottom-0 z-20': props.fixed }"
    :style="{ height: `${props.height}px` }"
    class="qin-layout-footer border-border bg-background/95 shrink-0 border-t backdrop-blur"
  >
    <slot>
      <div
        class="text-muted-foreground flex h-full items-center justify-center gap-x-1.5 px-4 text-xs"
      >
        <template v-if="props.copyright">
          <span class="whitespace-nowrap"> © {{ props.copyright.date }} </span>
          <a
            v-if="companyHref"
            :href="companyHref"
            class="hover:text-foreground whitespace-nowrap underline-offset-2 transition-colors duration-200 hover:underline"
            rel="noopener noreferrer"
            target="_blank"
          >
            {{ props.copyright.companyName }}
          </a>
          <span v-else class="whitespace-nowrap">
            {{ props.copyright.companyName }}
          </span>
          <template v-if="props.copyright.icp">
            <span aria-hidden="true">·</span>
            <a
              :href="icpHref"
              class="hover:text-foreground whitespace-nowrap underline-offset-2 transition-colors duration-200 hover:underline"
              rel="noopener noreferrer"
              target="_blank"
            >
              {{ props.copyright.icp }}
            </a>
          </template>
        </template>
        <span v-else-if="props.text" class="whitespace-nowrap">{{
          props.text
        }}</span>
      </div>
    </slot>
  </footer>
</template>
