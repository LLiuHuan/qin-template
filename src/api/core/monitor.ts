import { requestClient } from '@/api/request';

const MONITOR_BASE_URL = '/admin/system/monitor';
const ONLINE_SESSION_BASE_URL = '/admin/system/online-sessions';

/** 主机静态标识与运行时长；时间字段均为 Unix 秒。 */
interface MonitorHostSection {
  bootTime: number;
  hostname: string;
  kernelArch: string;
  kernelVer: string;
  platform: string;
  platformVer: string;
  uptimeSecond: number;
}

interface MonitorCPUSection {
  cores: number;
  load1: number;
  load5: number;
  load15: number;
  logical: number;
  modelName: string;
  usedPercent: number;
}

/** 物理内存与交换分区，单位均为字节。 */
interface MonitorMemorySection {
  available: number;
  swapTotal: number;
  swapUsed: number;
  total: number;
  used: number;
  usedPercent: number;
}

/** 单个挂载点容量，单位均为字节。 */
interface MonitorDiskSection {
  free: number;
  fsType: string;
  path: string;
  total: number;
  used: number;
  usedPercent: number;
}

/** Go 进程自身状态；堆与系统申请量均为字节。 */
interface MonitorRuntimeSection {
  goVersion: string;
  goroutines: number;
  heapAlloc: number;
  heapSys: number;
  liveObjects: number;
  numGC: number;
  processStart: number;
  sys: number;
}

/** 一次主机资源快照；lite 模式下 disks 恒为空数组。 */
interface MonitorHostSnapshot {
  collectedAt: number;
  cpu: MonitorCPUSection;
  disks: MonitorDiskSection[];
  host: MonitorHostSection;
  memory: MonitorMemorySection;
  runtime: MonitorRuntimeSection;
  /** 单项采集失败说明；部分失败不影响整体返回。 */
  warnings: string[];
}

interface OnlineSessionListParams {
  ip?: string;
  page?: number;
  pageSize?: number;
  userId?: number | string;
  username?: string;
}

/** 一条在线会话；tokenKey 仅用于强制下线，绝不展示完整值。 */
interface OnlineSessionRecord {
  absoluteExpireAt: number;
  app: string;
  avatar: string;
  browser: string;
  deptId: number;
  device: string;
  expireAt: number;
  ip: string;
  loginAt: number;
  os: string;
  realName: string;
  refreshAt: number;
  refreshCount: number;
  tokenKey: string;
  userId: number;
  username: string;
}

interface OnlineSessionListResult {
  list: OnlineSessionRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

const MonitorAPI = {
  /** 采集一次主机快照；lite 为 true 时跳过分区枚举。 */
  async getHostSnapshotApi(lite = false): Promise<MonitorHostSnapshot> {
    return requestClient.get<MonitorHostSnapshot>(`${MONITOR_BASE_URL}/host`, {
      params: { lite },
    });
  },

  async getOnlineSessionListApi(
    params: OnlineSessionListParams = {},
  ): Promise<OnlineSessionListResult> {
    const result = await requestClient.get<Partial<OnlineSessionListResult>>(
      ONLINE_SESSION_BASE_URL,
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

  /** 强制下线一条会话；后端按会话键撤销，不接受原始 JWT。 */
  async kickOnlineSessionApi(tokenKey: string): Promise<void> {
    await requestClient.post(`${ONLINE_SESSION_BASE_URL}/kick`, { tokenKey });
  },
};

export default MonitorAPI;
export type {
  MonitorCPUSection,
  MonitorDiskSection,
  MonitorHostSection,
  MonitorHostSnapshot,
  MonitorMemorySection,
  MonitorRuntimeSection,
  OnlineSessionListParams,
  OnlineSessionListResult,
  OnlineSessionRecord,
};
