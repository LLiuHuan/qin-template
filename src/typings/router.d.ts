import 'vue-router';

declare module 'vue-router' {
  /** 框架扩展的路由元数据。 */
  interface RouteMeta {
    /** 路由标题。 */
    title?: string;
    /** 菜单和标签图标。 */
    icon?: string;
    /** 菜单徽标。 */
    badge?: number | string;
    /** 菜单排序。 */
    order?: number;
    /** 外部链接地址。 */
    href?: string;
    /** 外部链接是否在新窗口打开。 */
    openInNewWindow?: boolean;
    /** 在框架内容区内嵌展示的 HTTP(S) 地址或站内绝对路径。 */
    iframeSrc?: string;
    /** iframe Permissions Policy，例如 clipboard-read; clipboard-write。 */
    iframeAllow?: string;
    /** iframe sandbox；省略时使用框架的安全默认值。 */
    iframeSandbox?: string;
    /** 是否从菜单隐藏。 */
    isHide?: boolean;
    /**
     * 是否只从菜单隐藏当前路由本身（对齐 vben-admin 的 `hideInMenu`）。
     *
     * 与 `isHide` 的区别：`isHide` 会把整棵子树从菜单中移除；`hideInMenu`
     * 只隐藏自身，路由仍照常注册、可访问，若它有子路由则把子路由提升到
     * 当前层级展示。两者同时设置时 `isHide` 优先。
     */
    hideInMenu?: boolean;
    /** 是否从标签栏隐藏。 */
    isHideTab?: boolean;
    /** 是否启用页面缓存。 */
    keepAlive?: boolean;
    /** 是否为不可关闭的常驻标签。 */
    fixedTab?: boolean;
    /** 面包屑是否隐藏该级。 */
    hideInBreadcrumb?: boolean;
    /** 菜单是否隐藏子级。 */
    hideChildrenInMenu?: boolean;
    /** 激活菜单路径。 */
    activePath?: string;
    /**
     * 是否用 `activePath` 对应的路由层级生成面包屑。
     *
     * 典型场景：列表页 → 详情页，详情页不进菜单但希望面包屑显示「列表页 → 详情页」。
     * 关闭时面包屑只按当前路由层级生成。
     *
     * @default false
     */
    breadcrumbUseActivePath?: boolean;
    /** 可访问角色。 */
    roles?: string[];
    /** 仅允许未登录用户访问，例如登录、注册和找回密码。 */
    guestOnly?: boolean;
    /** 无需登录和权限初始化即可访问的核心页面。 */
    ignoreAccess?: boolean;
    /** 当前会话是否已经成功加载过该页面。 */
    loaded?: boolean;
  }
}
