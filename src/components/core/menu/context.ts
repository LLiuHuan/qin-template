import type { InjectionKey, Ref } from 'vue';

interface MenuContext {
  /** 同一级菜单是否只允许展开一项。 */
  accordion: Ref<boolean>;
  /** 记录每个层级当前展开的菜单。 */
  openedKeys: Map<number, string>;
}

const menuContextKey: InjectionKey<MenuContext> = Symbol('qin-menu-context');

export { menuContextKey };
export type { MenuContext };
