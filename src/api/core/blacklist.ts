import { requestClient } from '@/api/request';

const BLACKLIST_BASE_URL = '/admin/blacklist';

/** 后端状态码：1 封禁中、2 已解封（与 consts.BlacklistStatus* 一致）。 */
const BlacklistStatus = {
  Banned: 1,
  Released: 2,
} as const;

interface BlacklistRecord {
  createdAt?: string;
  id: number;
  ip: string;
  remark?: string;
  status: number;
  updatedAt?: string;
}

interface BlacklistListParams {
  ip?: string;
  page?: number;
  pageSize?: number;
  remark?: string;
  status?: number;
}

interface BlacklistListResult {
  list: BlacklistRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

interface BlacklistEditPayload {
  id?: number;
  ip: string;
  remark?: string;
  status: number;
}

const BlacklistAPI = {
  async getListApi(
    params: BlacklistListParams = {},
  ): Promise<BlacklistListResult> {
    const result = await requestClient.get<Partial<BlacklistListResult>>(
      `${BLACKLIST_BASE_URL}/list`,
      { params },
    );
    return {
      list: result?.list ?? [],
      page: result?.page ?? 1,
      pageCount: result?.pageCount ?? 0,
      pageSize: result?.pageSize ?? params.pageSize ?? 10,
      totalCount: result?.totalCount ?? 0,
    };
  },

  async getDetailApi(id: number): Promise<BlacklistRecord> {
    return requestClient.get<BlacklistRecord>(`${BLACKLIST_BASE_URL}/view`, {
      params: { id },
    });
  },

  /** 新增或修改黑名单规则；IP 支持单地址、CIDR、逗号分隔列表与 `*`。 */
  async editApi(payload: BlacklistEditPayload): Promise<void> {
    await requestClient.post(`${BLACKLIST_BASE_URL}/edit`, payload);
  },

  async deleteApi(id: number): Promise<void> {
    await requestClient.post(`${BLACKLIST_BASE_URL}/delete`, { id });
  },

  async updateStatusApi(id: number, status: number): Promise<void> {
    await requestClient.post(`${BLACKLIST_BASE_URL}/status`, { id, status });
  },
};

export default BlacklistAPI;
export { BlacklistStatus };
export type {
  BlacklistEditPayload,
  BlacklistListParams,
  BlacklistListResult,
  BlacklistRecord,
};
