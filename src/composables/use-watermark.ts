import { onUnmounted, readonly, shallowRef } from 'vue';

import type { Watermark, WatermarkOptions } from 'watermark-js-plus';

/**
 * 管理全局水印实例。
 *
 * 使用 watermark-js-plus 提供的变更与销毁能力，避免手写 DOM 水印造成
 * 布局覆盖、重复节点和组件卸载后残留等问题。
 */
export function useWatermark() {
  const watermark = shallowRef<Watermark>();
  let options: Partial<WatermarkOptions> = {
    content: '',
    contentType: 'text',
    fontColor: '#111827',
    fontSize: '16px',
    globalAlpha: 0.14,
    height: 160,
    layout: 'default',
    parent: 'body',
    rotate: -22,
    width: 240,
    // 全局水印需要覆盖抽屉、对话框等 Portal 弹层。
    zIndex: 2_147_483_647,
  };
  let operation = Promise.resolve();
  let disposed = false;

  /** 串行执行创建、更新和销毁，避免快速切换时生成失去引用的重复水印。 */
  function enqueue(task: () => Promise<void> | void): Promise<void> {
    operation = operation
      .catch(() => undefined)
      .then(task)
      .catch(() => {
        // 第三方组件失败时清理半成品，后续偏好变化仍可重新尝试创建。
        watermark.value?.destroy();
        watermark.value = undefined;
      });
    return operation;
  }

  function updateWatermark(
    nextOptions: Partial<WatermarkOptions>,
  ): Promise<void> {
    options = { ...options, ...nextOptions };
    const currentOptions = { ...options };

    return enqueue(async () => {
      if (disposed) return;

      if (!watermark.value) {
        const { Watermark } = await import('watermark-js-plus');
        if (disposed) return;
        const instance = new Watermark(currentOptions);
        await instance.create();
        if (disposed) {
          instance.destroy();
          return;
        }
        watermark.value = instance;
        return;
      }

      await watermark.value.changeOptions(currentOptions);
    });
  }

  function destroyWatermark(): Promise<void> {
    return enqueue(() => {
      watermark.value?.destroy();
      watermark.value = undefined;
    });
  }

  onUnmounted(() => {
    disposed = true;
    watermark.value?.destroy();
    watermark.value = undefined;
  });

  return {
    destroyWatermark,
    updateWatermark,
    watermark: readonly(watermark),
  };
}
