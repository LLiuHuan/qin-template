import { requestClient } from '@/api/request';

const DEPT_BASE_URL = '/admin/dept';

/** 部门实体字段，与后端 q_sys_dept 表对齐。 */
interface DeptRecord {
  code: string;
  createdAt: number;
  createdBy: string;
  email: string;
  id: number;
  leader: string;
  level: number;
  mobile: string;
  name: string;
  pid: number;
  remark: string;
  sort: number;
  status: number;
  tree: string;
  type: string;
  updatedAt: number;
  updatedBy: string;
}

/** 由扁平部门列表构建的前端树节点。 */
interface DeptTreeNode extends DeptRecord {
  children?: DeptTreeNode[];
  /** 是否命中当前筛选条件，用于在结果中高亮直接匹配项。 */
  matched?: boolean;
}

interface DeptListParams {
  code?: string;
  leader?: string;
  name?: string;
}

interface DeptListResult {
  ids: number[];
  list: DeptRecord[];
}

interface DeptEditPayload {
  code: string;
  email?: string;
  id?: number;
  leader?: string;
  mobile?: string;
  name: string;
  pid: number;
  remark?: string;
  sort?: number;
  status: number;
  type: string;
}

/** 部门父节点选项节点。 */
interface DeptOptionNode {
  children?: DeptOptionNode[];
  disabled: boolean;
  id: number;
  name: string;
  pid: number;
}

/** 后端状态码：1 启用、2 禁用。 */
const DeptStatus = {
  Disabled: 2,
  Enabled: 1,
} as const;

/**
 * 部门类型取值，与后端 consts 保持一致；后端只接受这四个值。
 * Department type values matching the backend constants; the backend accepts only these four.
 */
const DeptType = {
  Company: 'company',
  Merchant: 'merchant',
  Tenant: 'tenant',
  User: 'user',
} as const;

const DeptAPI = {
  /** 查询部门列表；后端按树先序返回扁平列表并附带命中节点 ID。 */
  async getDeptListApi(params: DeptListParams = {}): Promise<DeptListResult> {
    const result = await requestClient.get<Partial<DeptListResult>>(
      `${DEPT_BASE_URL}/list`,
      { params },
    );
    return { ids: result?.ids ?? [], list: result?.list ?? [] };
  },

  async getDeptDetailApi(id: number): Promise<DeptRecord> {
    return requestClient.get<DeptRecord>(`${DEPT_BASE_URL}/view`, {
      params: { id },
    });
  },

  /** 新增或修改部门；id 大于 0 时表示修改。 */
  async editDeptApi(payload: DeptEditPayload): Promise<void> {
    await requestClient.post(`${DEPT_BASE_URL}/edit`, payload);
  },

  async deleteDeptApi(id: number): Promise<void> {
    await requestClient.post(`${DEPT_BASE_URL}/delete`, { id });
  },

  /** 读取当前最大排序，供新增时给出建议值。 */
  async getDeptMaxSortApi(): Promise<number> {
    const result = await requestClient.get<{ sort?: number }>(
      `${DEPT_BASE_URL}/max-sort`,
    );
    return Number(result?.sort ?? 0);
  },

  /** 读取完整部门关系树，用于上级部门选择。 */
  async getDeptTreeOptionApi(): Promise<DeptOptionNode[]> {
    const result = await requestClient.get<DeptOptionNode[] | null>(
      `${DEPT_BASE_URL}/tree-option`,
    );
    return result ?? [];
  },
};

export default DeptAPI;
export { DeptStatus, DeptType };
export type {
  DeptEditPayload,
  DeptListParams,
  DeptListResult,
  DeptOptionNode,
  DeptRecord,
  DeptTreeNode,
};
