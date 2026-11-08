import { requestClient } from '@/api/request';

/** 日志中心的四类日志，各自拥有独立的列表/详情/删除/清理/导出端点。 */
const LogKind = {
  Auth: 'auth',
  Operations: 'operations',
  Requests: 'requests',
  Services: 'services',
} as const;

type LogKindType = (typeof LogKind)[keyof typeof LogKind];

const LOG_BASE_URL = '/admin/logs';

/** 单条日志的安全投影；各家族字段不同，页面按列定义读取。 */
interface LogRecord {
  id: number;
  [key: string]: unknown;
}

interface LogListResult {
  list: LogRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

interface LogCleanupResult {
  deleted: number;
  hasMore: boolean;
}

interface LogExportResult {
  blob: Blob;
  filename: string;
}

type LogListParams = Record<string, unknown>;

function baseUrl(kind: LogKindType): string {
  return `${LOG_BASE_URL}/${kind}`;
}

/** 从 Content-Disposition 提取文件名；缺失时按日志类型给一个稳定回退名。 */
function resolveFilename(disposition: unknown, kind: LogKindType): string {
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
  if (plain?.[1]) return plain[1];
  return `${kind}-logs.csv`;
}

const AuditLogAPI = {
  async getLogListApi(
    kind: LogKindType,
    params: LogListParams = {},
  ): Promise<LogListResult> {
    const result = await requestClient.get<Partial<LogListResult>>(
      baseUrl(kind),
      { params },
    );
    return {
      list: (result?.list ?? []) as LogRecord[],
      page: result?.page ?? 1,
      pageCount: result?.pageCount ?? 0,
      pageSize: result?.pageSize ?? Number(params.pageSize ?? 10),
      totalCount: result?.totalCount ?? 0,
    };
  },

  async getLogDetailApi(kind: LogKindType, id: number): Promise<LogRecord> {
    return requestClient.get<LogRecord>(`${baseUrl(kind)}/detail`, {
      params: { id },
    });
  },

  /** 按明确 ID 集合删除；后端单次上限 100 条，重复 ID 会被拒绝。 */
  async deleteLogApi(kind: LogKindType, ids: number[]): Promise<void> {
    await requestClient.delete(baseUrl(kind), { data: { ids } });
  },

  /** 分批清理早于截止时间的日志；before 必须是过去的 Unix 秒。 */
  async cleanupLogApi(
    kind: LogKindType,
    before: number,
    limit: number,
  ): Promise<LogCleanupResult> {
    const result = await requestClient.post<Partial<LogCleanupResult>>(
      `${baseUrl(kind)}/cleanup`,
      { before, limit },
    );
    return {
      deleted: Number(result?.deleted ?? 0),
      hasMore: Boolean(result?.hasMore),
    };
  },

  /** 同步导出有界 CSV；响应直接是文件，不经过统一 JSON 包装。 */
  async exportLogApi(
    kind: LogKindType,
    params: LogListParams = {},
    limit = 1000,
  ): Promise<LogExportResult> {
    const response = await requestClient.download(`${baseUrl(kind)}/export`, {
      params: { ...params, limit },
      responseReturn: 'raw',
    });
    const headers = response.headers as Record<string, unknown> | undefined;
    const disposition =
      headers?.['content-disposition'] ??
      (typeof headers?.get === 'function'
        ? (headers.get as (name: string) => unknown)('content-disposition')
        : undefined);
    return {
      blob: response.data as Blob,
      filename: resolveFilename(disposition, kind),
    };
  },
};

export default AuditLogAPI;
export { LogKind };
export type {
  LogCleanupResult,
  LogExportResult,
  LogKindType,
  LogListParams,
  LogListResult,
  LogRecord,
};
