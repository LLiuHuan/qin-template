/** 框架通知中心使用的最小数据结构，业务层可以在此基础上扩展。 */
export interface FrameworkNotification {
  /** 通知唯一标识。 */
  id: string | number;
  /** 通知标题。 */
  title: string;
  /** 简短内容。 */
  description?: string;
  /** 可选图标。 */
  icon?: string;
  /** 是否已读。 */
  read?: boolean;
  /** 展示时间文本。 */
  time?: string;
}
