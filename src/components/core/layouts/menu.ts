import type { Component } from 'vue';
import type { LocationQueryRaw } from 'vue-router';

/**
 * 框架菜单的统一数据结构。
 *
 * 业务路由、后端菜单和具体组件库都应先转换成该结构，布局层不直接依赖
 * Element Plus、Ant Design Vue 等组件库的菜单类型。
 */
interface FrameworkMenu {
  /** 菜单唯一标识，未传时使用 path。 */
  key?: string;
  /** 菜单标题。 */
  name: string;
  /** 路由地址或外链地址。 */
  path: string;
  /** Iconify 图标名、远程图片地址或 Vue 图标组件。 */
  icon?: Component | string;
  /** 子菜单。 */
  children?: FrameworkMenu[];
  /** 菜单右侧徽标。 */
  badge?: number | string;
  /** 路由查询参数。 */
  query?: LocationQueryRaw;
  /** 是否隐藏菜单。 */
  hide?: boolean;
  /** 菜单排序值，数值越小越靠前。 */
  order?: number;
  /** 是否在新窗口打开。 */
  openInNewWindow?: boolean;
}

type FrameworkMenuMode = 'horizontal' | 'vertical';

export type { FrameworkMenu, FrameworkMenuMode };
