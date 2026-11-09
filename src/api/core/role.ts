import { requestClient } from '@/api/request';

const ROLE_BASE_URL = '/admin/role';

/** 角色实体字段，与后端 q_sys_role 表对齐。 */
interface RoleRecord {
  code: string;
  createdAt: number;
  createdBy: string;
  dataScope: number;
  deletedAt: number;
  deletedBy: string;
  id: number;
  level: number;
  name: string;
  pid: number;
  remark: string;
  sort: number;
  status: number;
  tree: string;
  updatedAt: number;
  updatedBy: string;
}

/** 角色列表按根节点分页返回的树节点。 */
interface RoleTreeNode extends RoleRecord {
  children?: RoleTreeNode[];
  label: string;
  value: number;
}

interface RoleListParams {
  code?: string;
  name?: string;
  page?: number;
  pageSize?: number;
}

interface RoleListResult {
  list: RoleTreeNode[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

/**
 * 角色的白名单写载荷。
 * `dataScope` 目前不在角色编辑接口的入参里，因此这里不定义，避免提交后被静默忽略。
 */
interface RoleEditPayload {
  code: string;
  id?: number;
  name: string;
  pid: number;
  remark?: string;
  sort?: number;
  status: number;
}

/** 后端状态码：1 启用、2 禁用。 */
const RoleStatus = {
  Disabled: 2,
  Enabled: 1,
} as const;

/**
 * 数据范围取值，与后端 consts 保持一致。
 * 注意 q_sys_role 实体的注释与常量不一致，常量才是运行时事实。
 */
const RoleDataScope = {
  All: 1,
  CurrentDept: 2,
  DeptAndSub: 3,
  CustomDept: 4,
  Self: 5,
  SelfAndSub: 6,
  SelfAndAllSub: 7,
} as const;

/**
 * 数据范围选项。
 *
 * 后端只返回当前可以真正落地过滤的范围：自定义部门与上下级关系缺少必要的关系数据，
 * 因此不会出现在候选里，界面也不应该把它们渲染成可选值。
 */
interface RoleDataScopeOption {
  children?: { label: string; value: number }[];
  key: number;
  label: string;
  type?: string;
  value?: number;
}

const RoleAPI = {
  /** 查询按根节点分页的角色树。 */
  async getRoleListApi(params: RoleListParams = {}): Promise<RoleListResult> {
    return requestClient.get<RoleListResult>(`${ROLE_BASE_URL}/list`, {
      params,
    });
  },

  async getRoleDetailApi(id: number): Promise<RoleRecord> {
    return requestClient.get<RoleRecord>(`${ROLE_BASE_URL}/view`, {
      params: { id },
    });
  },

  /** 新增或修改角色；id 大于 0 时表示修改。 */
  async editRoleApi(payload: RoleEditPayload): Promise<void> {
    await requestClient.post(`${ROLE_BASE_URL}/edit`, payload);
  },

  async deleteRoleApi(id: number): Promise<void> {
    await requestClient.post(`${ROLE_BASE_URL}/delete`, { id });
  },

  async updateRoleStatusApi(id: number, status: number): Promise<void> {
    await requestClient.put(`${ROLE_BASE_URL}/status`, { id, status });
  },

  /** 获取可选的启用角色树，用于上级角色与角色选择。 */
  async getRoleOptionsApi(): Promise<RoleTreeNode[]> {
    const result = await requestClient.get<{ list?: RoleTreeNode[] }>(
      `${ROLE_BASE_URL}/option`,
    );
    return result?.list ?? [];
  },

  /** 获取可分配的数据范围选项。 */
  async getRoleDataScopeOptionsApi(): Promise<RoleDataScopeOption[]> {
    const result = await requestClient.get<{ list?: RoleDataScopeOption[] }>(
      `${ROLE_BASE_URL}/data-scope/select`,
    );
    return result?.list ?? [];
  },

  /** 更新角色数据范围；接口只接受可落地的取值。 */
  async editRoleDataScopeApi(id: number, dataScope: number): Promise<void> {
    await requestClient.post(`${ROLE_BASE_URL}/data-scope/edit`, {
      dataScope,
      id,
    });
  },
};

export default RoleAPI;
export { RoleDataScope, RoleStatus };
export type {
  RoleDataScopeOption,
  RoleEditPayload,
  RoleListParams,
  RoleListResult,
  RoleRecord,
  RoleTreeNode,
};
