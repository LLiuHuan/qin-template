import { requestClient } from '@/api/request';

const DATA_POLICY_BASE_URL = '/admin/data-policies';
const BINDING_BASE_URL = '/admin/data-policy-bindings';
const AUDIT_BASE_URL = '/admin/data-policy-audits';

/** 受保护操作，与后端 datapolicy.Action 一致。 */
const DataPolicyAction = [
  'read',
  'create',
  'update',
  'delete',
  'export',
] as const;

type DataPolicyActionType = (typeof DataPolicyAction)[number];

/** 效果：允许或拒绝；同一决策中拒绝优先。 */
const DataPolicyEffect = {
  Allow: 'allow',
  Deny: 'deny',
} as const;

/** 结构化范围类型，与后端 datapolicy.ScopeKind 一致。 */
const DataPolicyScope = {
  ActorDepartmentTrees: 'actor_department_trees',
  ActorDepartments: 'actor_departments',
  All: 'all',
  DepartmentTrees: 'department_trees',
  Departments: 'departments',
  Self: 'self',
  Users: 'users',
} as const;

type DataPolicyScopeType =
  (typeof DataPolicyScope)[keyof typeof DataPolicyScope];

interface DataPolicyRecord {
  actions: DataPolicyActionType[];
  createdAt?: number;
  createdBy?: string;
  description?: string;
  effect: string;
  id: number;
  policyCode: string;
  policyName: string;
  priority: number;
  resource: string;
  scopeIds?: number[];
  scopeKind: string;
  status: number;
  updatedAt?: number;
  updatedBy?: string;
}

interface DataPolicyMutation {
  actions: DataPolicyActionType[];
  description?: string;
  effect: string;
  policyName: string;
  priority: number;
  resource: string;
  scopeIds?: number[];
  scopeKind: string;
  status: number;
}

interface DataPolicyCreatePayload extends DataPolicyMutation {
  policyCode: string;
}

interface DataPolicyUpdatePayload extends DataPolicyMutation {
  id: number;
}

interface DataPolicyListParams {
  page?: number;
  pageSize?: number;
  policyCode?: string;
  policyName?: string;
  resource?: string;
  status?: number;
}

interface DataPolicyListResult {
  list: DataPolicyRecord[];
  total: number;
}

interface DataPolicyBinding {
  expireAt: number;
  policyId: number;
}

interface DataPolicyBindingsResult {
  bindings: DataPolicyBinding[];
  subject: string;
}

interface DataPolicyAudit {
  actor: string;
  afterSnapshot?: unknown;
  beforeSnapshot?: unknown;
  createdAt: number;
  id: number;
  operation: string;
  subject: string;
  targetId: number;
  targetType: string;
}

interface DataPolicyAuditListParams {
  actor?: string;
  createdAt?: number[];
  page?: number;
  pageSize?: number;
  subject?: string;
  targetId?: number;
  targetType?: string;
}

interface DataPolicyAuditListResult {
  list: DataPolicyAudit[];
  total: number;
}

interface DataPolicyPreviewResult {
  action: string;
  allowedDepartmentIds?: number[];
  allowedUserIds?: number[];
  allowsAll: boolean;
  consumerRegistered: boolean;
  deniedAll: boolean;
  deniedDepartmentIds?: number[];
  deniedUserIds?: number[];
  enforcementEnabled: boolean;
  hasAccessibleScope: boolean;
  ready: boolean;
  reason: string;
  resource: string;
  subjects?: string[];
  supportedActions?: string[];
  unrestricted: boolean;
  userId: number;
}

const DataPolicyAPI = {
  async getListApi(
    params: DataPolicyListParams = {},
  ): Promise<DataPolicyListResult> {
    const result = await requestClient.get<Partial<DataPolicyListResult>>(
      DATA_POLICY_BASE_URL,
      { params },
    );
    return { list: result?.list ?? [], total: result?.total ?? 0 };
  },

  async getDetailApi(id: number): Promise<DataPolicyRecord> {
    return requestClient.get<DataPolicyRecord>(
      `${DATA_POLICY_BASE_URL}/detail`,
      { params: { id } },
    );
  },

  async createApi(payload: DataPolicyCreatePayload): Promise<void> {
    await requestClient.post(DATA_POLICY_BASE_URL, payload);
  },

  async updateApi(payload: DataPolicyUpdatePayload): Promise<void> {
    await requestClient.put(DATA_POLICY_BASE_URL, payload);
  },

  async deleteApi(id: number): Promise<void> {
    await requestClient.delete(DATA_POLICY_BASE_URL, { data: { id } });
  },

  async updateStatusApi(id: number, status: number): Promise<void> {
    await requestClient.put(`${DATA_POLICY_BASE_URL}/status`, { id, status });
  },

  /** 查询一个完整主体 key（如 user:1 / role:2 / dept:3）的数据策略绑定。 */
  async getBindingsApi(subject: string): Promise<DataPolicyBindingsResult> {
    const result = await requestClient.get<Partial<DataPolicyBindingsResult>>(
      BINDING_BASE_URL,
      { params: { subject } },
    );
    return {
      bindings: result?.bindings ?? [],
      subject: result?.subject ?? subject,
    };
  },

  /** 完整替换一个主体的绑定；空数组表示清空。 */
  async replaceBindingsApi(
    subject: string,
    bindings: DataPolicyBinding[],
  ): Promise<void> {
    await requestClient.put(BINDING_BASE_URL, { bindings, subject });
  },

  async getAuditListApi(
    params: DataPolicyAuditListParams = {},
  ): Promise<DataPolicyAuditListResult> {
    const result = await requestClient.get<Partial<DataPolicyAuditListResult>>(
      AUDIT_BASE_URL,
      { params },
    );
    return { list: result?.list ?? [], total: result?.total ?? 0 };
  },

  async getAuditDetailApi(id: number): Promise<DataPolicyAudit> {
    return requestClient.get<DataPolicyAudit>(`${AUDIT_BASE_URL}/detail`, {
      params: { id },
    });
  },

  /** 预检一个启用用户在指定资源操作上的有效决策与启用准备度。 */
  async previewApi(params: {
    action: string;
    resource: string;
    userId: number;
  }): Promise<DataPolicyPreviewResult> {
    return requestClient.get<DataPolicyPreviewResult>(
      `${DATA_POLICY_BASE_URL}/preview`,
      { params },
    );
  },
};

export default DataPolicyAPI;
export { DataPolicyAction, DataPolicyEffect, DataPolicyScope };
export type {
  DataPolicyActionType,
  DataPolicyAudit,
  DataPolicyAuditListParams,
  DataPolicyAuditListResult,
  DataPolicyBinding,
  DataPolicyBindingsResult,
  DataPolicyCreatePayload,
  DataPolicyListParams,
  DataPolicyListResult,
  DataPolicyMutation,
  DataPolicyPreviewResult,
  DataPolicyRecord,
  DataPolicyScopeType,
  DataPolicyUpdatePayload,
};
