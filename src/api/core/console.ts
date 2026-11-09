import { requestClient } from '@/api/request';

const CONSOLE_BASE_URL = '/admin/console';

/** 控制台统计窗口，后端把任意输入收敛到 1–90 天。 */
interface ConsoleWindowParams {
  days?: number;
}

/** 用户规模与增长。 */
interface ConsoleUserStats {
  total: number;
  enabled: number;
  disabled: number;
  newInWindow: number;
  newPrevious: number;
  /** 新增环比增长率，单位为百分比。 */
  growthRate: number;
}

/** 登录行为统计。 */
interface ConsoleSignInStats {
  successInWindow: number;
  failureInWindow: number;
  successPrevious: number;
  failurePrevious: number;
  uniqueUsersInWindow: number;
  /** 最近一次登录成功时间（Unix 秒），0 表示没有记录。 */
  lastSuccessAt: number;
}

/** 一个模块的操作次数。 */
interface ConsoleModuleCount {
  module: string;
  total: number;
}

/** 操作审计统计。 */
interface ConsoleOperationStats {
  inWindow: number;
  previous: number;
  topModules: ConsoleModuleCount[];
}

/** 通知投递与阅读统计。 */
interface ConsoleNoticeStats {
  published: number;
  total: number;
  unread: number;
  readRate: number;
}

/** 在线与基础设施规模。 */
interface ConsoleSystemStats {
  onlineSessions: number;
  onlineUsers: number;
  roles: number;
  permissions: number;
  menus: number;
  departments: number;
}

interface ConsoleOverview {
  /** 统计生成时间（Unix 秒）。 */
  generatedAt: number;
  /** 实际生效的窗口天数。 */
  windowDays: number;
  windowStart: number;
  windowEnd: number;
  users: ConsoleUserStats;
  signIns: ConsoleSignInStats;
  operations: ConsoleOperationStats;
  notices: ConsoleNoticeStats;
  system: ConsoleSystemStats;
}

/** 单日趋势。 */
interface ConsoleTrendDay {
  date: string;
  start: number;
  newUsers: number;
  signInSuccess: number;
  signInFailure: number;
  operations: number;
}

interface ConsoleTrends {
  generatedAt: number;
  windowDays: number;
  /** 连续日期序列，缺失日期由后端补零。 */
  days: ConsoleTrendDay[];
}

const ConsoleAPI = {
  /** 查询总览统计；需要 sys:console:view 权限码。 */
  async getOverviewApi(
    params: ConsoleWindowParams = {},
  ): Promise<ConsoleOverview> {
    return requestClient.get<ConsoleOverview>(`${CONSOLE_BASE_URL}/overview`, {
      params,
    });
  },

  /** 查询按天聚合的趋势；缺失日期会补零而不是跳过。 */
  async getTrendsApi(params: ConsoleWindowParams = {}): Promise<ConsoleTrends> {
    return requestClient.get<ConsoleTrends>(`${CONSOLE_BASE_URL}/trends`, {
      params,
    });
  },
};

export default ConsoleAPI;
export type {
  ConsoleModuleCount,
  ConsoleNoticeStats,
  ConsoleOperationStats,
  ConsoleOverview,
  ConsoleSignInStats,
  ConsoleSystemStats,
  ConsoleTrendDay,
  ConsoleTrends,
  ConsoleUserStats,
  ConsoleWindowParams,
};
