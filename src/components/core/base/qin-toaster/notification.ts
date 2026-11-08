import type { ExternalToast } from '@/components/ui/sonner';
import { toast } from '@/components/ui/sonner';

const NOTIFICATION_TEST_ID_PREFIX = 'qin-toast-';
let notificationId = 0;

export interface NotificationOptions extends Omit<
  ExternalToast,
  'id' | 'testId'
> {
  id?: string;
}

/**
 * 统一创建应用提示，并把内部消息 ID 暴露为仅供公共容器识别的测试标记。
 * 业务代码无需直接依赖 Sonner 的消息状态和关闭实现。
 */
export function notify(
  message: string,
  options: NotificationOptions = {},
): string | number {
  const { id: configuredId, ...toastOptions } = options;
  const id = configuredId ?? `notification-${++notificationId}`;
  return toast(message, {
    ...toastOptions,
    id,
    testId: `${NOTIFICATION_TEST_ID_PREFIX}${id}`,
  });
}

/** 关闭由 notify 创建的目标消息；未知 Toast 交给其原始交互处理。 */
export function dismissNotification(testId: string | undefined): boolean {
  if (!testId?.startsWith(NOTIFICATION_TEST_ID_PREFIX)) return false;
  toast.dismiss(testId.slice(NOTIFICATION_TEST_ID_PREFIX.length));
  return true;
}
