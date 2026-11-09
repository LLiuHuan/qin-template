import { requestClient } from '@/api/request';

/** 插件接口前缀；控制器挂在 /admin 分组下。 */
// Addon endpoints live under the /admin group.
const ADDONS_BASE_URL = '/admin/addons';

/** 后端安装状态：1 已安装、2 未安装、3 已卸载（与 consts.AddonsInstallStatus* 一致）。 */
// Backend install states: 1 installed, 2 not installed, 3 uninstalled.
const AddonInstallStatus = {
  Installed: 1,
  NotInstalled: 2,
  Uninstalled: 3,
} as const;

/** 插件分组：1 功能扩展、2 主要业务、3 第三方插件、4 小程序。 */
// Addon groups: 1 extension, 2 business, 3 third-party, 4 mini app.
const AddonGroup = {
  Business: 2,
  MiniApp: 4,
  Plug: 1,
  ThirdParty: 3,
} as const;

/**
 * 配置项支持的键值类型；后端还接受 float，这里一并列出以正确回显历史数据。
 * Supported configuration types; the backend also accepts float, listed here so legacy rows render.
 */
const AddonConfigTypeOptions = [
  'string',
  'int',
  'uint',
  'bool',
  'float',
  'datetime',
  'date',
] as const;

/** 配置项状态沿用系统状态码：1 启用、2 停用。 */
// Configuration status reuses the system codes: 1 enabled, 2 disabled.
const AddonConfigStatus = {
  Enabled: 1,
  Disabled: 2,
} as const;

/** 插件列表中的一条记录，合并注册表元数据与安装记录。 */
// One addon row merging registry metadata with installation records.
interface AddonRecord {
  author?: string;
  brief?: string;
  description?: string;
  group: number;
  installedAt?: null | string;
  installedVersion?: string;
  label?: string;
  logo?: string;
  name: string;
  /** 是否注册到当前进程；未注册的记录只能展示历史状态。 */
  // Whether the addon is registered in this process; unregistered rows are historical only.
  registered: boolean;
  rootPath?: string;
  status: number;
  upgradable: boolean;
  updatedAt?: null | string;
  version?: string;
}

/** 插件详情，额外带有配置项数量。 */
// Addon detail with the configuration entry count.
interface AddonDetail extends AddonRecord {
  configCount: number;
}

/** 一个插件配置项。 */
// One addon configuration entry.
interface AddonConfigRecord {
  addonName: string;
  createdAt?: null | string;
  defaultValue?: string;
  group: string;
  id: number;
  isDefault?: number;
  key: string;
  name?: string;
  sort?: number;
  status: number;
  tip?: string;
  type: string;
  updatedAt?: null | string;
  value?: string;
}

interface AddonListParams {
  group?: number;
  name?: string;
  onlyRegistered?: boolean;
  page?: number;
  pageSize?: number;
  status?: number;
}

interface AddonListResult {
  list: AddonRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

interface AddonConfigPayload {
  addonName: string;
  defaultValue?: string;
  group?: string;
  /** 0 或不传表示新增。 */
  // Zero or absent means create.
  id?: number;
  key: string;
  name?: string;
  sort?: number;
  status: number;
  tip?: string;
  type: string;
  value?: string;
}

const AddonsAPI = {
  /**
   * 分页查询插件，合并注册表与安装记录。
   * Page addons by merging the registry with installation records.
   */
  async getListApi(params: AddonListParams = {}): Promise<AddonListResult> {
    const result = await requestClient.get<Partial<AddonListResult>>(
      ADDONS_BASE_URL,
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
   * 查询一个插件的详情与配置项数量。
   * Fetch one addon with its configuration entry count.
   */
  async getDetailApi(name: string): Promise<AddonDetail> {
    return requestClient.get<AddonDetail>(`${ADDONS_BASE_URL}/detail`, {
      params: { name },
    });
  },

  /**
   * 安装一个已注册插件。
   * Install a registered addon.
   */
  async installApi(name: string): Promise<AddonRecord> {
    return requestClient.post<AddonRecord>(`${ADDONS_BASE_URL}/install`, {
      name,
    });
  },

  /**
   * 把已安装插件升级到骨架声明的版本。
   * Upgrade an installed addon to the version declared by its skeleton.
   */
  async upgradeApi(name: string): Promise<AddonRecord> {
    return requestClient.post<AddonRecord>(`${ADDONS_BASE_URL}/upgrade`, {
      name,
    });
  },

  /**
   * 卸载插件；dropData 为 true 时同时删除其配置项。
   * Uninstall an addon; dropData also removes its configuration entries.
   */
  async uninstallApi(name: string, dropData = false): Promise<AddonRecord> {
    return requestClient.post<AddonRecord>(`${ADDONS_BASE_URL}/uninstall`, {
      dropData,
      name,
    });
  },

  /**
   * 查询某个插件的配置项，按排序值升序返回。
   * List the configuration entries of one addon ordered by sort.
   */
  async getConfigListApi(addonName: string): Promise<AddonConfigRecord[]> {
    const result = await requestClient.get<{ list?: AddonConfigRecord[] }>(
      `${ADDONS_BASE_URL}/configs`,
      { params: { addonName } },
    );
    return result?.list ?? [];
  },

  /**
   * 新增或修改一个配置项；键名在插件内必须唯一。
   * Create or update one configuration entry; keys must be unique within an addon.
   */
  async saveConfigApi(payload: AddonConfigPayload): Promise<AddonConfigRecord> {
    return requestClient.post<AddonConfigRecord>(
      `${ADDONS_BASE_URL}/configs`,
      payload,
    );
  },

  /**
   * 删除一个配置项；后端按单条 ID 删除。
   * Delete one configuration entry by id.
   */
  async deleteConfigApi(id: number): Promise<void> {
    await requestClient.delete(`${ADDONS_BASE_URL}/configs`, { data: { id } });
  },
};

export default AddonsAPI;
export {
  AddonConfigStatus,
  AddonConfigTypeOptions,
  AddonGroup,
  AddonInstallStatus,
};
export type {
  AddonConfigPayload,
  AddonConfigRecord,
  AddonDetail,
  AddonListParams,
  AddonListResult,
  AddonRecord,
};
