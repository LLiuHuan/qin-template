import { requestClient } from '@/api/request';

const CRON_BASE_URL = '/admin/cron';
const CRON_GROUP_BASE_URL = '/admin/cron-groups';

/** 任务并发策略，与后端 consts.CronPolicy* 一致。 */
const CronPolicy = {
  /** 并行：同一任务允许多次同时执行。 */
  Same: 1,
  /** 单例：同一任务同时只允许一次执行。 */
  Single: 2,
  /** 单次：只执行一次。 */
  Once: 3,
  /** 多次：按 count 指定次数执行。 */
  Times: 4,
} as const;

/** 运行时同步命令状态，与后端 cronsync.Status* 一致。 */
const CronSyncStatus = {
  Pending: 1,
  Processing: 2,
  Applied: 3,
  Failed: 4,
  Superseded: 5,
} as const;

/** 人工执行状态，与后端 cronexec.Status* 一致。 */
const CronExecutionStatus = {
  Pending: 1,
  Processing: 2,
  Succeeded: 3,
  Failed: 4,
  TimedOut: 5,
  Canceled: 6,
  Unknown: 7,
} as const;

/** 计划运行状态，与后端 cronrun.Status* 一致。 */
const CronRunStatus = {
  Processing: 1,
  Succeeded: 2,
  Failed: 3,
  Unknown: 4,
} as const;

const CronStatus = {
  Disabled: 2,
  Enabled: 1,
} as const;

interface CronGroupRecord {
  createdAt?: number;
  id: number;
  isDefault: number;
  name: string;
  pid: number;
  remark?: string;
  sort: number;
  status: number;
  supName?: string;
  updatedAt?: number;
}

interface CronGroupTreeNode {
  children?: CronGroupTreeNode[];
  disabled?: boolean;
  id: number;
  isDefault: number;
  key?: number;
  label?: string;
  name: string;
  pid: number;
  sort: number;
  status: number;
  value?: number;
}

interface CronGroupEditPayload {
  id?: number;
  isDefault: number;
  name: string;
  pid: number;
  remark?: string;
  sort: number;
  status: number;
}

interface CronJobRecord {
  count: number;
  createdAt?: number;
  groupId: number;
  groupName?: string;
  id: number;
  name: string;
  params?: string;
  pattern: string;
  policy: number;
  remark?: string;
  sort: number;
  status: number;
  title: string;
  updatedAt?: number;
}

interface CronJobEditPayload {
  count: number;
  groupId: number;
  id?: number;
  name: string;
  params?: string;
  pattern: string;
  policy: number;
  remark?: string;
  sort: number;
  title: string;
}

interface CronRuntimeSyncRecord {
  appliedAt?: number;
  attempts: number;
  availableAt?: number;
  createdAt?: number;
  desiredStatus: number;
  id: number;
  lastError?: string;
  status: number;
  taskId: number;
  updatedAt?: number;
  version: number;
}

interface CronExecutionRecord {
  createdAt?: number;
  durationMs?: number;
  finishedAtMs?: number;
  id: number;
  lastError?: string;
  requestKey: string;
  requestedBy?: string;
  requestedById?: number;
  startedAtMs?: number;
  status: number;
  taskId: number;
  taskName: string;
  taskTitle: string;
  timeoutSeconds: number;
  updatedAt?: number;
}

interface CronExecutionLog {
  capturedBytes?: number;
  content: string;
  createdAt?: number;
  encodingReplaced?: boolean;
  executionId: number;
  sourceBytes?: number;
  status: number;
  taskId: number;
  truncated?: boolean;
  updatedAt?: number;
}

interface CronRunRecord {
  capturedBytes?: number;
  createdAt?: number;
  durationMs?: number;
  encodingReplaced?: boolean;
  finishedAtMs?: number;
  id: number;
  lastError?: string;
  sourceBytes?: number;
  startedAtMs?: number;
  status: number;
  taskId: number;
  taskName: string;
  taskTitle: string;
  truncated?: boolean;
  updatedAt?: number;
}

interface CronRunLog {
  capturedBytes?: number;
  content: string;
  createdAt?: number;
  encodingReplaced?: boolean;
  runId: number;
  sourceBytes?: number;
  status: number;
  taskId: number;
  truncated?: boolean;
  updatedAt?: number;
}

interface PageResult {
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

interface Paged<T> extends PageResult {
  list: T[];
}

type CronJobListResult = Paged<CronJobRecord>;
type CronExecutionListResult = Paged<CronExecutionRecord>;
type CronRunListResult = Paged<CronRunRecord>;
type CronGroupListResult = Paged<CronGroupRecord>;

interface CronJobListParams {
  groupId?: number;
  name?: string;
  page?: number;
  pageSize?: number;
  status?: number;
}

interface CronActorListParams {
  page?: number;
  pageSize?: number;
  status?: number;
  taskId?: number;
}

async function readPage<T>(
  url: string,
  params: Record<string, unknown>,
  fallbackPageSize: number,
): Promise<Paged<T>> {
  const result = await requestClient.get<Partial<Paged<T>>>(url, { params });
  return {
    list: result?.list ?? [],
    page: result?.page ?? 1,
    pageCount: result?.pageCount ?? 0,
    pageSize: result?.pageSize ?? fallbackPageSize,
    totalCount: result?.totalCount ?? 0,
  };
}

const CronAPI = {
  /* ------------------------------ 定时任务 ------------------------------ */

  async getJobListApi(
    params: CronJobListParams = {},
  ): Promise<CronJobListResult> {
    return readPage<CronJobRecord>(
      `${CRON_BASE_URL}/list`,
      {
        groupId: params.groupId,
        name: params.name,
        page: params.page,
        pageSize: params.pageSize,
        status: params.status,
      },
      params.pageSize ?? 10,
    );
  },

  async getJobDetailApi(id: number): Promise<CronJobRecord> {
    return requestClient.get<CronJobRecord>(`${CRON_BASE_URL}/view`, {
      params: { id },
    });
  },

  /** 新增或修改禁用态草稿；启用中的任务必须先停用才能编辑。 */
  async editJobApi(payload: CronJobEditPayload): Promise<void> {
    await requestClient.post(`${CRON_BASE_URL}/edit`, payload);
  },

  /** 删除一个禁用态任务。 */
  async deleteJobApi(id: number): Promise<void> {
    await requestClient.delete(`${CRON_BASE_URL}/delete`, { data: { id } });
  },

  /** 写入期望状态并创建运行时同步命令。 */
  async updateJobStatusApi(
    id: number,
    status: number,
  ): Promise<CronRuntimeSyncRecord> {
    return requestClient.put<CronRuntimeSyncRecord>(`${CRON_BASE_URL}/status`, {
      id,
      status,
    });
  },

  async getJobMaxSortApi(groupId: number): Promise<number> {
    const result = await requestClient.get<{ sort?: number }>(
      `${CRON_BASE_URL}/max-sort`,
      { params: { groupId } },
    );
    return result?.sort ?? 0;
  },

  async getJobRuntimeSyncApi(taskId: number): Promise<CronRuntimeSyncRecord> {
    return requestClient.get<CronRuntimeSyncRecord>(
      `${CRON_BASE_URL}/runtime-sync`,
      { params: { taskId } },
    );
  },

  async retryRuntimeSyncApi(id: number): Promise<CronRuntimeSyncRecord> {
    return requestClient.post<CronRuntimeSyncRecord>(
      `${CRON_BASE_URL}/runtime-sync/retry`,
      { id },
    );
  },

  /** 提交一次人工执行；requestKey 是调用方幂等键，重复提交必须复用同一值。 */
  async executeJobApi(payload: {
    requestKey: string;
    taskId: number;
    timeoutSeconds: number;
  }): Promise<CronExecutionRecord> {
    return requestClient.post<CronExecutionRecord>(
      `${CRON_BASE_URL}/execute`,
      payload,
    );
  },

  async getExecutionListApi(
    params: CronActorListParams = {},
  ): Promise<CronExecutionListResult> {
    return readPage<CronExecutionRecord>(
      `${CRON_BASE_URL}/executions`,
      {
        page: params.page,
        pageSize: params.pageSize,
        status: params.status,
        taskId: params.taskId,
      },
      params.pageSize ?? 10,
    );
  },

  async getExecutionDetailApi(id: number): Promise<CronExecutionRecord> {
    return requestClient.get<CronExecutionRecord>(
      `${CRON_BASE_URL}/executions/detail`,
      { params: { id } },
    );
  },

  async getExecutionLogApi(id: number): Promise<CronExecutionLog> {
    return requestClient.get<CronExecutionLog>(
      `${CRON_BASE_URL}/executions/log`,
      { params: { id } },
    );
  },

  async getRunListApi(
    params: CronActorListParams = {},
  ): Promise<CronRunListResult> {
    return readPage<CronRunRecord>(
      `${CRON_BASE_URL}/runs`,
      {
        page: params.page,
        pageSize: params.pageSize,
        status: params.status,
        taskId: params.taskId,
      },
      params.pageSize ?? 10,
    );
  },

  async getRunDetailApi(id: number): Promise<CronRunRecord> {
    return requestClient.get<CronRunRecord>(`${CRON_BASE_URL}/runs/detail`, {
      params: { id },
    });
  },

  async getRunLogApi(id: number): Promise<CronRunLog> {
    return requestClient.get<CronRunLog>(`${CRON_BASE_URL}/runs/log`, {
      params: { id },
    });
  },

  /* ------------------------------ 任务分组 ------------------------------ */

  async getGroupListApi(
    params: {
      name?: string;
      page?: number;
      pageSize?: number;
      status?: number;
    } = {},
  ): Promise<CronGroupListResult> {
    return readPage<CronGroupRecord>(
      `${CRON_GROUP_BASE_URL}/list`,
      {
        name: params.name,
        page: params.page,
        pageSize: params.pageSize,
        status: params.status,
      },
      params.pageSize ?? 10,
    );
  },

  async getGroupDetailApi(id: number): Promise<CronGroupRecord> {
    return requestClient.get<CronGroupRecord>(`${CRON_GROUP_BASE_URL}/view`, {
      params: { id },
    });
  },

  async editGroupApi(payload: CronGroupEditPayload): Promise<void> {
    await requestClient.post(`${CRON_GROUP_BASE_URL}/edit`, payload);
  },

  async deleteGroupApi(id: number): Promise<void> {
    await requestClient.delete(`${CRON_GROUP_BASE_URL}/delete`, {
      data: { id },
    });
  },

  async updateGroupStatusApi(id: number, status: number): Promise<void> {
    await requestClient.put(`${CRON_GROUP_BASE_URL}/status`, { id, status });
  },

  async getGroupSelectApi(): Promise<CronGroupTreeNode[]> {
    const result = await requestClient.get<{ list?: CronGroupTreeNode[] }>(
      `${CRON_GROUP_BASE_URL}/select`,
    );
    return result?.list ?? [];
  },

  async getGroupMaxSortApi(pid: number): Promise<number> {
    const result = await requestClient.get<{ sort?: number }>(
      `${CRON_GROUP_BASE_URL}/max-sort`,
      { params: { pid } },
    );
    return result?.sort ?? 0;
  },
};

export default CronAPI;
export {
  CronExecutionStatus,
  CronPolicy,
  CronRunStatus,
  CronStatus,
  CronSyncStatus,
};
export type {
  CronExecutionListResult,
  CronExecutionLog,
  CronExecutionRecord,
  CronGroupEditPayload,
  CronGroupListResult,
  CronGroupRecord,
  CronGroupTreeNode,
  CronJobEditPayload,
  CronJobListParams,
  CronJobListResult,
  CronJobRecord,
  CronRunListResult,
  CronRunLog,
  CronRunRecord,
  CronRuntimeSyncRecord,
};
