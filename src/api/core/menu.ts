import { requestClient } from '@/api/request';

interface BackendMenuRoute {
  children?: BackendMenuRoute[];
  component?: string;
  meta?: Record<string, unknown>;
  name: string;
  path: string;
  redirect?: string;
}

const MenuAPI = {
  /** 后端权限模式使用当前 Bearer token 获取该用户的菜单路由。 */
  async getMenusApi(): Promise<BackendMenuRoute[]> {
    return requestClient.get<BackendMenuRoute[]>('/menu/all');
  },
};

export default MenuAPI;
export type { BackendMenuRoute };
