import { requestClient } from '@/api/request';
import type { SubjectType } from './permission';

const MENU_BASE_URL = '/admin/menu';

/**
 * 通配菜单 ID。
 * 持久化为该值时表示主体可见全部启用菜单，读取时由服务端展开，不落库具体菜单。
 */
const WILDCARD_MENU_ID = 0;

interface BackendMenuRoute {
  children?: BackendMenuRoute[];
  component?: string;
  meta?: Record<string, unknown>;
  name: string;
  path: string;
  redirect?: string;
}

/** 菜单实体字段，与后端 q_sys_menu 表对齐；层级和关系树由服务端维护。 */
interface MenuRecord {
  activePath: string;
  alwaysShow: number;
  component: string;
  fixedTab: number;
  icon: string;
  id: number;
  isFullPage: number;
  isHide: number;
  isHideTab: number;
  isIframe: number;
  keepAlive: number;
  level: number;
  link: string;
  params: string;
  permission: string;
  pid: number;
  redirect: string;
  routeName: string;
  routePath: string;
  showBadge: number;
  showTextBadge: string;
  sort: number;
  status: number;
  title: string;
  tree: string;
  type: number;
}

/** 管理列表按根节点分页返回的菜单树节点。 */
interface MenuTreeNode extends MenuRecord {
  children?: MenuTreeNode[];
  key: number;
  label: string;
}

interface MenuListParams {
  page?: number;
  pageSize?: number;
  routeName?: string;
  status?: number;
  title?: string;
  type?: number;
}

interface MenuListResult {
  list: MenuTreeNode[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

/**
 * 新增或修改菜单的白名单载荷。
 * 树路径、层级和审计字段不接受客户端覆盖，因此这里不定义它们。
 */
interface MenuEditPayload {
  activePath?: string;
  alwaysShow?: number;
  component?: string;
  fixedTab?: number;
  icon?: string;
  id?: number;
  isFullPage?: number;
  isHide?: number;
  isHideTab?: number;
  isIframe?: number;
  keepAlive?: number;
  link?: string;
  params?: string;
  permission?: string;
  pid: number;
  redirect?: string;
  routeName: string;
  routePath: string;
  showBadge?: number;
  showTextBadge?: string;
  sort?: number;
  status: number;
  title: string;
  type: number;
}

/** 可作为父节点的菜单选项节点。 */
interface MenuOptionNode {
  children?: MenuOptionNode[];
  disabled: boolean;
  label: string;
  value: number;
}

/** 一个用户、角色或部门主体的菜单可见性授权。 */
interface MenuVisibilityGrant {
  /** 可见菜单 ID；包含 {@link WILDCARD_MENU_ID} 时表示全部启用菜单。 */
  menuIds: number[];
  subjectId: number;
  subjectType: SubjectType;
}

/** 菜单类型：1-菜单 2-目录 3-外链 4-按钮。 */
const MenuType = {
  Button: 4,
  Directory: 2,
  External: 3,
  Page: 1,
} as const;

const MenuAPI = {
  /** 后端权限模式使用当前 Bearer token 获取该用户的菜单路由。 */
  async getMenusApi(): Promise<BackendMenuRoute[]> {
    return requestClient.get<BackendMenuRoute[]>('/menu/all');
  },

  /** 查询按根节点分页的管理菜单树。 */
  async getMenuListApi(params: MenuListParams = {}): Promise<MenuListResult> {
    return requestClient.get<MenuListResult>(`${MENU_BASE_URL}/list`, {
      params,
    });
  },

  async getMenuDetailApi(id: number): Promise<MenuRecord> {
    return requestClient.get<MenuRecord>(`${MENU_BASE_URL}/view`, {
      params: { id },
    });
  },

  /** 新增或修改菜单；id 大于 0 时表示修改。 */
  async editMenuApi(payload: MenuEditPayload): Promise<void> {
    await requestClient.post(`${MENU_BASE_URL}/edit`, payload);
  },

  async deleteMenuApi(id: number): Promise<void> {
    await requestClient.post(`${MENU_BASE_URL}/delete`, { id });
  },

  async updateMenuStatusApi(id: number, status: number): Promise<void> {
    await requestClient.put(`${MENU_BASE_URL}/status`, { id, status });
  },

  /** 获取父节点选项树；服务端只返回可作为父节点的启用菜单。 */
  async getMenuOptionsApi(): Promise<MenuOptionNode[]> {
    const result = await requestClient.get<{ list?: MenuOptionNode[] }>(
      `${MENU_BASE_URL}/option`,
    );
    return result?.list ?? [];
  },

  /** 读取一个主体已持久化的菜单可见性授权；0 表示“全部菜单”通配。 */
  async getMenuVisibilityApi(
    subjectType: SubjectType,
    subjectId: number,
  ): Promise<MenuVisibilityGrant> {
    const result = await requestClient.get<Partial<MenuVisibilityGrant>>(
      `${MENU_BASE_URL}/visibility`,
      { params: { subjectId, subjectType } },
    );
    return {
      menuIds: result?.menuIds ?? [],
      subjectId: result?.subjectId ?? subjectId,
      subjectType: result?.subjectType ?? subjectType,
    };
  },

  /** 完整替换主体菜单可见性；空数组表示清空该主体的全部可见性授权。 */
  async replaceMenuVisibilityApi(
    subjectType: SubjectType,
    subjectId: number,
    menuIds: number[],
  ): Promise<void> {
    await requestClient.put(`${MENU_BASE_URL}/visibility`, {
      menuIds,
      subjectId,
      subjectType,
    });
  },
};

export default MenuAPI;
export { MenuType, WILDCARD_MENU_ID };
export type {
  BackendMenuRoute,
  MenuEditPayload,
  MenuListParams,
  MenuListResult,
  MenuOptionNode,
  MenuRecord,
  MenuTreeNode,
  MenuVisibilityGrant,
};
