import { requestClient } from '@/api/request';

const CODEGEN_BASE_URL = '/admin/codegen';

/** 生成类型，与后端 consts.GenCodesType* 一致；只有 10/11 已实现。 */
const CodegenType = {
  Curd: 10,
  Tree: 11,
  Queue: 20,
  Cron: 30,
} as const;

/** 生成方案状态，与后端 consts.GenCodesStatus* 一致。 */
const CodegenStatus = {
  Ok: 1,
  Wait: 2,
  Fail: 3,
} as const;

/** 生成方式，与后端 consts.GenCodesBuildMeth* 一致。 */
const CodegenBuildMeth = {
  Create: 1,
  Cover: 2,
  Skip: 3,
  Ignore: 4,
} as const;

/** 通用下拉选项。 */
interface CodegenSelectOption {
  disabled?: boolean;
  label: string;
  name?: string;
  value: number | string;
}

/** 一个生成模板；`value` 是模板在配置数组中的下标，提交时要原样回传。 */
interface CodegenTemplateOption {
  isAddon: boolean;
  label: string;
  name: string;
  value: number | string;
}

/** 一种生成类型及其模板。 */
interface CodegenTypeOption {
  label: string;
  name: string;
  templates: CodegenTemplateOption[];
  value: number;
}

/** 生成器下拉选项集合。 */
interface CodegenOptions {
  addons: CodegenSelectOption[];
  buildMeth: CodegenSelectOption[];
  db: CodegenSelectOption[];
  dictMode: unknown[];
  formMode: CodegenSelectOption[];
  formRole: CodegenSelectOption[];
  genType: CodegenTypeOption[];
  linkMode: CodegenSelectOption[];
  status: CodegenSelectOption[];
  tableAlign: CodegenSelectOption[];
  treeStyleType: CodegenSelectOption[];
  whereMode: CodegenSelectOption[];
}

/** 可生成的数据表选项。 */
interface CodegenTableOption {
  daoName: string;
  defAlias: string;
  defTableComment: string;
  defVarName: string;
  label: string;
  name: string;
  value: string;
}

/** 字段生成属性，结构与后端 `model.GenCodesColumn` 一致。 */
interface CodegenColumn {
  align: string;
  dataType: string;
  dc: string;
  defaultValue: unknown;
  dictType: number;
  formGridSpan: number;
  formMode: string;
  formRole: string;
  goName: string;
  goType: string;
  id: number;
  index: string;
  isAllowNull: string;
  isEdit: boolean;
  isExport: boolean;
  isList: boolean;
  isQuery: boolean;
  isSort: boolean;
  length: number;
  name: string;
  queryWhere: string;
  required: boolean;
  sqlType: string;
  tsName: string;
  tsType: string;
  unique: boolean;
  width: number;
}

/** 生成方案实体，字段与后端 `entity.SysGenCodes` 对齐。 */
interface CodegenPlan {
  addonName?: string;
  createdAt?: string;
  daoName?: string;
  dbName: string;
  genTemplate: number;
  genType: number;
  id: number;
  masterColumns?: CodegenColumn[] | string | null;
  options?: Record<string, unknown> | string | null;
  status: number;
  tableComment: string;
  tableName: string;
  updatedAt?: string;
  varName: string;
}

interface CodegenPlanListParams {
  genType?: number;
  page?: number;
  pageSize?: number;
  status?: number;
  tableName?: string;
  varName?: string;
}

interface CodegenPlanListResult {
  list: CodegenPlan[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

/** 一个候选输出文件。 */
interface CodegenFile {
  content: string;
  meth: number;
  path: string;
  required: boolean;
}

interface CodegenPreviewResult {
  config?: Record<string, unknown>;
  views?: Record<string, CodegenFile>;
}

interface CodegenBuildResult {
  id: number;
  note: string;
  status: number;
}

const CodegenAPI = {
  async getPlanListApi(
    params: CodegenPlanListParams = {},
  ): Promise<CodegenPlanListResult> {
    const result = await requestClient.get<Partial<CodegenPlanListResult>>(
      `${CODEGEN_BASE_URL}/plans`,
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

  async getPlanDetailApi(id: number): Promise<CodegenPlan> {
    return requestClient.get<CodegenPlan>(`${CODEGEN_BASE_URL}/plans/detail`, {
      params: { id },
    });
  },

  async savePlanApi(payload: Partial<CodegenPlan>): Promise<CodegenPlan> {
    return requestClient.post<CodegenPlan>(
      `${CODEGEN_BASE_URL}/plans`,
      payload,
    );
  },

  async deletePlanApi(id: number): Promise<void> {
    await requestClient.delete(`${CODEGEN_BASE_URL}/plans`, { data: { id } });
  },

  async updatePlanStatusApi(id: number, status: number): Promise<void> {
    await requestClient.put(`${CODEGEN_BASE_URL}/plans/status`, { id, status });
  },

  async getOptionsApi(): Promise<CodegenOptions> {
    return requestClient.get<CodegenOptions>(`${CODEGEN_BASE_URL}/options`);
  },

  async getTablesApi(name: string): Promise<CodegenTableOption[]> {
    const result = await requestClient.get<{ list?: CodegenTableOption[] }>(
      `${CODEGEN_BASE_URL}/tables`,
      { params: { name } },
    );
    return result?.list ?? [];
  },

  async getColumnsApi(
    name: string,
    table: string,
  ): Promise<CodegenSelectOption[]> {
    const result = await requestClient.get<{ list?: CodegenSelectOption[] }>(
      `${CODEGEN_BASE_URL}/columns`,
      { params: { name, table } },
    );
    return result?.list ?? [];
  },

  /** 读取字段的生成属性；新建方案时用它生成 masterColumns 初值。 */
  async getColumnAttrsApi(
    name: string,
    table: string,
  ): Promise<CodegenColumn[]> {
    const result = await requestClient.get<{ list?: CodegenColumn[] }>(
      `${CODEGEN_BASE_URL}/columns/detail`,
      { params: { isLink: 0, name, table } },
    );
    return result?.list ?? [];
  },

  /** 生成预览，不写入任何文件。 */
  async previewApi(
    payload: Partial<CodegenPlan>,
  ): Promise<CodegenPreviewResult> {
    return requestClient.post<CodegenPreviewResult>(
      `${CODEGEN_BASE_URL}/preview`,
      payload,
    );
  },

  /** 写入生成文件；已保存方案会同步把状态改为成功或失败。 */
  async buildApi(payload: Partial<CodegenPlan>): Promise<CodegenBuildResult> {
    return requestClient.post<CodegenBuildResult>(
      `${CODEGEN_BASE_URL}/build`,
      payload,
    );
  },
};

export default CodegenAPI;
export { CodegenBuildMeth, CodegenStatus, CodegenType };
export type {
  CodegenBuildResult,
  CodegenColumn,
  CodegenFile,
  CodegenOptions,
  CodegenPlan,
  CodegenPlanListParams,
  CodegenPlanListResult,
  CodegenPreviewResult,
  CodegenSelectOption,
  CodegenTableOption,
  CodegenTemplateOption,
  CodegenTypeOption,
};
