import { computed, getCurrentScope, onScopeDispose, reactive, ref } from 'vue';
import type { ComputedRef, Ref } from 'vue';

import { $t } from '@/locales';

/**
 * 列表页通用状态机：查询条件 / 分页 / 加载 / 错误 / 刷新全部收口到这里。
 *
 * 只依赖 Vue，不 import 任何 UI 组件或 store：页面把 store / 路由参数读进
 * `query`，再把 `query` 与分页交给 `fetch` 适配接口即可。列表页的检索区、
 * 工具栏等视觉层由 `@/components/core/data-view` 的 QueryPanel / TableToolbar 负责。
 * 需要排序时把 sortField / sortOrder 之类的字段放进 `query`，由页面在 fetch 里映射成接口参数。
 */

/**
 * 查询条件：任意扁平对象，键与类型由页面用自己的 interface / type 声明。
 * 这里不用 Record<string, unknown> 约束，避免页面 interface 缺少索引签名而报类型错误。
 */
type ListQuery = object;

interface ListPageData<TRow> {
  list: TRow[];
  total: number;
}

interface UseListPageOptions<TRow, TQuery extends ListQuery> {
  /** 取数适配器：页面在此把 query 映射成具体接口参数，逻辑层不感知接口形状。 */
  fetch: (
    params: TQuery & { page: number; pageSize: number },
  ) => Promise<ListPageData<TRow>>;
  /**
   * 查询条件默认值。query 只应包含可 JSON 序列化的值（与偏好模块一致），
   * reset() 会按它做深拷贝恢复，嵌套对象（日期区间/级联）不与默认值共享引用。
   */
  queryDefaults: TQuery;
  /** 每页条数，默认 10。 */
  pageSize?: number;
  /** 是否在调用 composable 时立即加载，默认 true。 */
  immediate?: boolean;
}

interface UseListPageResult<TRow, TQuery extends ListQuery> {
  /** 当前页数据；请求失败时保留上一次成功的数据，避免整表清空。 */
  rows: Ref<TRow[]>;
  /** 服务端返回的总条数（不是当前页条数）。 */
  total: Ref<number>;
  /** 是否有请求在途（任何来源：首屏、查询、翻页、刷新）。 */
  loading: Ref<boolean>;
  /** 是否由查询/重置触发的请求在途，用于区分「查询中」与「翻页中」。 */
  searching: Ref<boolean>;
  /** 最近一次请求的错误文案；成功或发起新请求时清空。 */
  error: Ref<string | null>;
  /** 查询条件的响应式副本，页面直接 v-model 绑定即可。 */
  query: TQuery;
  page: Ref<number>;
  pageSize: Ref<number>;
  /** 总页数，最少为 1，便于分页条直接渲染。 */
  pageCount: ComputedRef<number>;
  /** 回到第 1 页并加载（查询条件使用当前值）。 */
  search: () => Promise<void>;
  /** 恢复 queryDefaults、回到第 1 页并加载。 */
  reset: () => Promise<void>;
  /** 保持当前页码与条件重新加载，供新增/编辑/删除成功后调用。 */
  refresh: () => Promise<void>;
  /** 切换页码；小于 1 或与当前页相同时忽略。 */
  changePage: (next: number) => Promise<void>;
  /** 切换每页条数；规则：回到第 1 页（避免原页码越界）。 */
  changePageSize: (next: number) => Promise<void>;
}

const DEFAULT_PAGE_SIZE = 10;
/**
 * 无 message 的兜底错误文案。
 *
 * 走语言包而不是硬编码中文：英文界面下同样要能读懂；i18n 尚未初始化（单元测试
 * 或极端启动失败）时退回中文，保证错误态始终有可读文案。
 */
function defaultErrorMessage(): string {
  try {
    return $t('request.error.unknown');
  } catch {
    return '列表加载失败';
  }
}

/**
 * 深拷贝查询条件：既用于初始化响应式副本，也用于 reset() 恢复默认值。
 * query 只含可序列化值（与偏好模块一致），因此 JSON 拷贝足够且不共享嵌套引用。
 */
function cloneQuery<TQuery extends ListQuery>(query: TQuery): TQuery {
  return JSON.parse(JSON.stringify(query)) as TQuery;
}

function toErrorMessage(thrown: unknown): string {
  if (thrown instanceof Error && thrown.message) return thrown.message;
  if (typeof thrown === 'string' && thrown) return thrown;
  return defaultErrorMessage();
}

function useListPage<TRow, TQuery extends ListQuery>(
  options: UseListPageOptions<TRow, TQuery>,
): UseListPageResult<TRow, TQuery> {
  // ref 会把泛型元素展开成 UnwrapRefSimple<TRow>，这里显式收窄回 TRow[]，
  // 页面拿到的行类型才与接口返回一致（运行时仍是深度响应式）。
  const rows = ref<TRow[]>([]) as Ref<TRow[]>;
  const total = ref(0);
  const loading = ref(false);
  const searching = ref(false);
  const error = ref<string | null>(null);
  const page = ref(1);
  const pageSize = ref(options.pageSize ?? DEFAULT_PAGE_SIZE);
  const query = reactive(cloneQuery(options.queryDefaults)) as TQuery;

  // 并发保护：只有最新一次请求允许写回 rows/total/error，旧请求晚回来时直接丢弃
  // （用请求序号而不是 AbortController，取数函数无需感知 signal）。
  let requestId = 0;

  // 卸载/作用域销毁后让在途响应失效：序号自增后，await 之后的写回全部被丢弃。
  if (getCurrentScope()) {
    onScopeDispose(() => {
      requestId += 1;
    });
  }

  const pageCount = computed(() =>
    Math.max(1, Math.ceil(total.value / Math.max(1, pageSize.value))),
  );

  /**
   * `searchRequest` 标记本次请求是否由查询/重置触发；
   * 请求序号在发起时自增，晚到的旧响应在 await 之后被丢弃。
   */
  async function load(searchRequest: boolean): Promise<void> {
    requestId += 1;
    const current = requestId;
    loading.value = true;
    searching.value = searchRequest;
    error.value = null;

    const params: TQuery & { page: number; pageSize: number } = {
      ...query,
      page: page.value,
      pageSize: pageSize.value,
    };

    try {
      const result = await options.fetch(params);
      if (current !== requestId) return;
      rows.value = result.list;
      total.value = result.total;
      // 末页删空后 total 变小，当前页可能越界（请求会返回空列表并显示“暂无数据”）：
      // 夹回最后一页再取一次。page 已被夹到合法值，后续请求不会再触发，不会死循环。
      // 注意这里与 `immediate` 无关：无论首屏是否自动加载，越界页都要夹回。
      if (page.value > pageCount.value) {
        page.value = pageCount.value;
        return load(searchRequest);
      }
    } catch (thrown) {
      if (current !== requestId) return;
      // 错误文案留给页面决定是否展示；请求拦截器通常已经统一提示过一次。
      error.value = toErrorMessage(thrown);
    } finally {
      if (current === requestId) {
        loading.value = false;
        searching.value = false;
      }
    }
  }

  async function search(): Promise<void> {
    page.value = 1;
    await load(true);
  }

  async function reset(): Promise<void> {
    // 先删掉后来塞进 query 的多余键（Object.assign 无法清理），
    // 再逐键恢复 defaults 的深拷贝；保持 reactive 对象引用不变，页面绑定不失效。
    const defaults = cloneQuery(options.queryDefaults);
    const defaultKeys = new Set(Object.keys(defaults));
    const queryRecord = query as Record<string, unknown>;
    for (const key of Object.keys(queryRecord)) {
      if (!defaultKeys.has(key)) delete queryRecord[key];
    }
    Object.assign(query, defaults);
    page.value = 1;
    await load(true);
  }

  async function refresh(): Promise<void> {
    await load(false);
  }

  async function changePage(next: number): Promise<void> {
    if (!Number.isFinite(next) || next < 1 || next === page.value) return;
    page.value = next;
    await load(false);
  }

  async function changePageSize(next: number): Promise<void> {
    if (!Number.isFinite(next) || next < 1 || next === pageSize.value) return;
    pageSize.value = next;
    // 每页条数变化后原页码可能越界，统一回到第 1 页。
    page.value = 1;
    await load(false);
  }

  if (options.immediate ?? true) void load(false);

  return {
    changePage,
    changePageSize,
    error,
    loading,
    page,
    pageCount,
    pageSize,
    query,
    refresh,
    reset,
    rows,
    search,
    searching,
    total,
  };
}

export { useListPage };
export type { ListPageData, ListQuery, UseListPageOptions, UseListPageResult };
