import { requestClient } from '@/api/request';

/** 服务许可证接口前缀；控制器挂在 /admin 分组下。 */
// Service-license endpoints live under the /admin group.
const SERVE_LICENSE_BASE_URL = '/admin/serve-licenses';

/** 后端状态码：1 启用、2 停用（与 consts.StatusEnabled/StatusDisable 一致）。 */
// Backend status codes: 1 enabled, 2 disabled, matching consts.StatusEnabled/StatusDisable.
const ServeLicenseStatus = {
  Enabled: 1,
  Disabled: 2,
} as const;

/** 列表中的一条许可证；列表不返回秘钥。 */
// One license row; the list never returns the secret.
interface ServeLicenseRecord {
  /** IP 白名单，多个 IP 用英文逗号分隔，* 表示不限制。 */
  // IP allow-list; separate multiple addresses with commas and use * for unlimited.
  allowedIps?: string;
  appid: string;
  /** 创建时间；列表为 gtime 文本，详情为 Unix 秒。 */
  // Creation time; the list uses gtime text and the detail uses Unix seconds.
  createdAt?: null | number | string;
  /** 到期时间；列表为 gtime 文本，详情为 Unix 秒。 */
  // Expiry; the list uses gtime text and the detail uses Unix seconds.
  endAt?: null | number | string;
  expired: boolean;
  group: string;
  id: number;
  lastActiveAt?: null | string;
  /** 最后登录时间；列表由 gtime 序列化为文本。 */
  // Last login time; the list serializes gtime into text.
  lastLoginAt?: null | string;
  loginTimes?: number;
  name: string;
  onlineLimit: number;
  remoteAddr?: string;
  remark?: string;
  /** 路由清单；null 表示使用默认分组路由。 */
  // Route list; null means the default group routes.
  routes?: null | string[];
  status: number;
  updatedAt?: null | number | string;
}

/** 详情返回完整实体，包含秘钥与 Unix 秒时间字段。 */
// The detail returns the full entity with the secret and Unix-second timestamps.
interface ServeLicenseDetail {
  allowedIps?: string;
  appid: string;
  createdAt?: null | number;
  /** 到期时间，Unix 秒。 */
  // Expiry in Unix seconds.
  endAt?: null | number;
  expired: boolean;
  group: string;
  id: number;
  lastActiveAt?: null | number;
  lastLoginAt?: null | number;
  loginTimes?: number;
  name: string;
  onlineLimit: number;
  remoteAddr?: string;
  remark?: string;
  routes?: null | string[];
  /** 应用秘钥，仅在详情中返回。 */
  // Application secret, only returned by the detail endpoint.
  secretKey?: string;
  status: number;
  updatedAt?: null | number;
}

interface ServeLicenseListParams {
  appid?: string;
  /** true 只看已过期，false 只看未过期；不传表示全部。 */
  // true lists expired only, false lists unexpired only; absent means all.
  expired?: boolean;
  group?: string;
  name?: string;
  page?: number;
  pageSize?: number;
  status?: number;
}

interface ServeLicenseListResult {
  list: ServeLicenseRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

interface ServeLicenseEditPayload {
  allowedIps?: string;
  appid: string;
  /** 到期时间，必须转换为 Unix 秒。 */
  // Expiry, which must be converted to Unix seconds.
  endAt: number;
  group: string;
  id?: number;
  name: string;
  onlineLimit: number;
  remark?: string;
  /** 留空时新增由服务端生成，修改则保留原值。 */
  // When blank the server generates it on create and keeps the existing one on update.
  secretKey?: string;
  status: number;
}

interface ServeLicenseExportResult {
  blob: Blob;
  filename: string;
}

/** 从 Content-Disposition 提取文件名，缺失时使用稳定的回退名。 */
// Extract the filename from Content-Disposition and fall back to a stable name.
function resolveFilename(disposition: unknown): string {
  const header = typeof disposition === 'string' ? disposition : '';
  const utf8 = /filename\*=UTF-8''([^;]+)/iu.exec(header);
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1]);
    } catch {
      return utf8[1];
    }
  }
  const plain = /filename="?([^";]+)"?/iu.exec(header);
  return plain?.[1] ?? 'serve-licenses.csv';
}

const ServeLicenseAPI = {
  /**
   * 分页查询服务许可证。
   * Page service licenses.
   */
  async getListApi(
    params: ServeLicenseListParams = {},
  ): Promise<ServeLicenseListResult> {
    const result = await requestClient.get<Partial<ServeLicenseListResult>>(
      SERVE_LICENSE_BASE_URL,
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

  /**
   * 查询一个许可证，包含秘钥与是否过期。
   * Fetch one license including its secret and expiry flag.
   */
  async getDetailApi(id: number): Promise<ServeLicenseDetail> {
    return requestClient.get<ServeLicenseDetail>(
      `${SERVE_LICENSE_BASE_URL}/detail`,
      { params: { id } },
    );
  },

  /**
   * 新增或修改许可证；新增沿用服务端生成秘钥的规则。
   * Create or update a license; creation relies on the server-generated secret.
   */
  async saveApi(payload: ServeLicenseEditPayload): Promise<ServeLicenseDetail> {
    return requestClient.post<ServeLicenseDetail>(
      SERVE_LICENSE_BASE_URL,
      payload,
    );
  },

  /**
   * 按明确 ID 集合删除许可证；后端单次上限 100 条。
   * Delete an explicit set of licenses; the backend caps each call at 100 ids.
   */
  async deleteApi(ids: number[]): Promise<void> {
    await requestClient.delete(SERVE_LICENSE_BASE_URL, { data: { id: ids } });
  },

  /**
   * 更新许可证启用状态。
   * Update the enabled state of a license.
   */
  async updateStatusApi(id: number, status: number): Promise<void> {
    await requestClient.put(`${SERVE_LICENSE_BASE_URL}/status`, { id, status });
  },

  /**
   * 覆盖许可证路由清单；传 null 回落到默认分组路由。
   * Replace the license route list; null falls back to the default group routes.
   */
  async assignRoutesApi(id: number, routes: null | string[]): Promise<void> {
    await requestClient.put(`${SERVE_LICENSE_BASE_URL}/routes`, { id, routes });
  },

  /**
   * 按当前筛选条件同步导出 CSV，秘钥不会进入导出文件。
   * Export a CSV with the current filters; the secret is never exported.
   */
  async exportApi(
    params: ServeLicenseListParams = {},
  ): Promise<ServeLicenseExportResult> {
    const response = await requestClient.download(
      `${SERVE_LICENSE_BASE_URL}/export`,
      { params, responseReturn: 'raw' },
    );
    const headers = response.headers as Record<string, unknown> | undefined;
    const disposition =
      headers?.['content-disposition'] ??
      (typeof headers?.get === 'function'
        ? (headers.get as (name: string) => unknown)('content-disposition')
        : undefined);
    return {
      blob: response.data as Blob,
      filename: resolveFilename(disposition),
    };
  },
};

export default ServeLicenseAPI;
export { ServeLicenseStatus };
export type {
  ServeLicenseDetail,
  ServeLicenseEditPayload,
  ServeLicenseExportResult,
  ServeLicenseListParams,
  ServeLicenseListResult,
  ServeLicenseRecord,
};
