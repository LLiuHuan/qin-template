import { requestClient } from '@/api/request';

const DICT_BASE_URL = '/admin/dict';
const DICT_ITEM_BASE_URL = '/admin/dict-items';

/** 后端状态码：1 启用、2 禁用（与 consts.StatusEnabled/StatusDisable 一致）。 */
const DictStatus = {
  Disabled: 2,
  Enabled: 1,
} as const;

/**
 * 字典类型树节点。
 *
 * 后端把实体字段、内置标记和树选择字段（label/value/key）放在同一结构里，
 * 内置字典只读，不能编辑或删除，因此必须单独标记而不是靠 id 判断。
 */
interface DictTypeNode {
  builtin?: boolean;
  children?: DictTypeNode[];
  code: string;
  disabled?: boolean;
  id: number;
  key?: number;
  label?: string;
  name: string;
  pid: number;
  remark?: string;
  status: number;
  value?: number;
}

interface DictTypeEditPayload {
  code: string;
  id?: number;
  name: string;
  pid: number;
  remark?: string;
  status: number;
}

/** 字典项记录：`code` 是所属字典编码，`key` 是后端补充的类型键。 */
interface DictItemRecord {
  code?: string;
  css?: string;
  id: number;
  isDefault: number;
  key?: string;
  label: string;
  remark?: string;
  sort: number;
  status: number;
  tag?: string;
  typeId: number;
  value: string;
}

interface DictItemEditPayload {
  css?: string;
  id?: number;
  isDefault: number;
  label: string;
  remark?: string;
  sort: number;
  status: number;
  tag?: string;
  typeId: number;
  value: string;
}

interface DictItemListParams {
  label?: string;
  page?: number;
  pageSize?: number;
  status?: number;
  type?: string;
  typeId: number;
  value?: string;
}

interface DictItemListResult {
  list: DictItemRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

interface DictOption {
  label: string;
  value: string;
}

const DictAPI = {
  /** 查询可编辑的数据库字典类型树。 */
  async getDictTreeApi(): Promise<DictTypeNode[]> {
    const result = await requestClient.get<{ list?: DictTypeNode[] }>(
      `${DICT_BASE_URL}/tree`,
    );
    return result?.list ?? [];
  },

  /** 新增或修改字典类型；id 大于 0 时表示修改。 */
  async editDictTypeApi(payload: DictTypeEditPayload): Promise<void> {
    await requestClient.post(`${DICT_BASE_URL}/edit`, payload);
  },

  /** 删除一个字典类型；内置类型由后端拒绝。 */
  async deleteDictTypeApi(id: number): Promise<void> {
    await requestClient.post(`${DICT_BASE_URL}/delete`, { id });
  },

  /** 按字典类型查询字典项，包含其后代类型的条目。 */
  async getDictItemListApi(
    params: DictItemListParams,
  ): Promise<DictItemListResult> {
    const result = await requestClient.get<Partial<DictItemListResult>>(
      `${DICT_ITEM_BASE_URL}/list`,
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

  /** 新增或修改字典项；id 大于 0 时表示修改。 */
  async editDictItemApi(payload: DictItemEditPayload): Promise<void> {
    await requestClient.post(`${DICT_ITEM_BASE_URL}/edit`, payload);
  },

  async deleteDictItemApi(id: number): Promise<void> {
    await requestClient.post(`${DICT_ITEM_BASE_URL}/delete`, { id });
  },

  /**
   * 读取指定编码的可用字典选项。
   *
   * 仅启用状态、且按排序输出的选项；内置字典与数据库字典使用同一入口。
   */
  async getDictOptionApi(type: string): Promise<DictOption[]> {
    const result = await requestClient.get<DictOption[] | null>(
      `${DICT_ITEM_BASE_URL}/options/${encodeURIComponent(type)}`,
    );
    return Array.isArray(result) ? result : [];
  },
};

export default DictAPI;
export { DictStatus };
export type {
  DictItemEditPayload,
  DictItemListParams,
  DictItemListResult,
  DictItemRecord,
  DictOption,
  DictTypeEditPayload,
  DictTypeNode,
};
