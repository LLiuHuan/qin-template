import { effectScope } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import { useListPage } from '@/composables/use-list-page';
import type { ListPageData } from '@/composables/use-list-page';

interface Row {
  id: number;
}

interface Query {
  keyword: string;
  status: string;
}

type Fetch = (
  params: Query & { page: number; pageSize: number },
) => Promise<ListPageData<Row>>;

const QUERY_DEFAULTS: Query = { keyword: '', status: '0' };

interface NestedQuery {
  keyword: string;
  range: { end: string; start: string };
}

type NestedFetch = (
  params: NestedQuery & { page: number; pageSize: number },
) => Promise<ListPageData<Row>>;

const NESTED_QUERY_DEFAULTS: NestedQuery = {
  keyword: '',
  range: { end: '', start: '' },
};

interface Deferred<T> {
  promise: Promise<T>;
  reject: (reason?: unknown) => void;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason?: unknown) => void = () => undefined;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return {
    promise,
    reject: (reason) => reject(reason),
    resolve: (value) => resolve(value),
  };
}

/** 等待 composable 内部的 await 链跑完；连续两次足以覆盖 load 的 try/finally。 */
async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

function createState(
  fetch: Fetch,
  options: { immediate?: boolean; pageSize?: number } = {},
) {
  return useListPage<Row, Query>({
    fetch,
    immediate: options.immediate ?? false,
    pageSize: options.pageSize,
    queryDefaults: QUERY_DEFAULTS,
  });
}

describe('useListPage', () => {
  it('loads the first page immediately with default query', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockResolvedValue({ list: [{ id: 1 }], total: 1 });

    const state = createState(fetchMock, { immediate: true });

    // 发起请求是同步的，loading 在挂载当帧立刻为 true。
    expect(state.loading.value).toBe(true);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith({
      keyword: '',
      page: 1,
      pageSize: 10,
      status: '0',
    });

    await flushMicrotasks();
    expect(state.loading.value).toBe(false);
    expect(state.rows.value).toEqual([{ id: 1 }]);
    expect(state.total.value).toBe(1);
    expect(state.error.value).toBeNull();
  });

  it('does not fetch when immediate is false', async () => {
    const fetchMock = vi.fn<Fetch>();
    const state = createState(fetchMock);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(state.rows.value).toEqual([]);
  });

  it('search resets to page 1 and marks the request as searching', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockResolvedValue({ list: [{ id: 7 }], total: 20 });
    const state = createState(fetchMock);
    state.page.value = 3;

    const request = state.search();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith({
      keyword: '',
      page: 1,
      pageSize: 10,
      status: '0',
    });
    expect(state.searching.value).toBe(true);
    expect(state.loading.value).toBe(true);

    await request;
    expect(state.searching.value).toBe(false);
    expect(state.page.value).toBe(1);
  });

  it('reset restores query defaults and goes back to page 1', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockResolvedValue({ list: [], total: 0 });
    const state = createState(fetchMock);
    state.query.keyword = 'abc';
    state.query.status = '2';
    state.page.value = 2;

    await state.reset();

    expect(state.query).toEqual({ keyword: '', status: '0' });
    expect(state.page.value).toBe(1);
    expect(fetchMock).toHaveBeenLastCalledWith({
      keyword: '',
      page: 1,
      pageSize: 10,
      status: '0',
    });
  });

  it('reset deep-copies nested defaults so later mutations do not leak', async () => {
    const fetchMock = vi.fn<NestedFetch>();
    fetchMock.mockResolvedValue({ list: [], total: 0 });
    const state = useListPage<Row, NestedQuery>({
      fetch: fetchMock,
      immediate: false,
      queryDefaults: NESTED_QUERY_DEFAULTS,
    });

    // 初始响应式副本就是深拷贝，不与 defaults 共享嵌套对象。
    expect(state.query.range).not.toBe(NESTED_QUERY_DEFAULTS.range);

    state.query.range.start = '2026-01-01';
    await state.reset();
    expect(state.query.range).toEqual({ end: '', start: '' });

    // reset 恢复的是 defaults 的深拷贝：改 query 嵌套对象不影响 defaults。
    state.query.range.end = '2026-12-31';
    expect(NESTED_QUERY_DEFAULTS.range).toEqual({ end: '', start: '' });

    await state.reset();
    expect(state.query.range).toEqual({ end: '', start: '' });
  });

  it('reset removes query keys that are not in defaults', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockResolvedValue({ list: [], total: 0 });
    const state = createState(fetchMock);

    // 页面/URL 同步等场景可能塞进 defaults 里没有的键。
    (state.query as unknown as Record<string, unknown>).extra = 'stale';
    await state.reset();

    expect('extra' in state.query).toBe(false);
    expect(Object.keys(state.query).toSorted()).toEqual(['keyword', 'status']);
    expect(state.query).toEqual(QUERY_DEFAULTS);
  });

  it('refresh keeps the current page and query for post-mutation reloads', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockResolvedValue({ list: [{ id: 2 }], total: 30 });
    const state = createState(fetchMock);
    state.page.value = 2;
    state.query.keyword = 'ip';

    await state.refresh();

    expect(state.page.value).toBe(2);
    expect(state.query.keyword).toBe('ip');
    expect(fetchMock).toHaveBeenLastCalledWith({
      keyword: 'ip',
      page: 2,
      pageSize: 10,
      status: '0',
    });
  });

  it('changePage ignores invalid or same page and loads the target page', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockResolvedValue({ list: [], total: 50 });
    const state = createState(fetchMock);

    await state.changePage(0);
    await state.changePage(1);
    expect(fetchMock).not.toHaveBeenCalled();

    await state.changePage(3);
    expect(state.page.value).toBe(3);
    expect(fetchMock).toHaveBeenLastCalledWith({
      keyword: '',
      page: 3,
      pageSize: 10,
      status: '0',
    });
  });

  it('changePageSize goes back to page 1 and updates pageCount', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockResolvedValue({ list: [], total: 25 });
    const state = createState(fetchMock);
    state.page.value = 2;

    await state.changePageSize(20);

    expect(state.pageSize.value).toBe(20);
    expect(state.page.value).toBe(1);
    expect(fetchMock).toHaveBeenLastCalledWith({
      keyword: '',
      page: 1,
      pageSize: 20,
      status: '0',
    });

    // 总数 25、每页 20 → 2 页；相同条数/非法条数不再请求。
    state.total.value = 25;
    expect(state.pageCount.value).toBe(2);
    await state.changePageSize(20);
    await state.changePageSize(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('clamps back to the last page when the current page falls out of range', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock
      .mockResolvedValueOnce({ list: [{ id: 21 }], total: 21 })
      .mockResolvedValueOnce({ list: [{ id: 3 }], total: 21 })
      // 第 3 页删掉最后一条后 total 变小，refresh 返回空列表且当前页已越界。
      .mockResolvedValueOnce({ list: [], total: 11 })
      .mockResolvedValueOnce({ list: [{ id: 2 }], total: 11 });

    const state = createState(fetchMock, { immediate: true });
    await flushMicrotasks();
    expect(state.pageCount.value).toBe(3);

    await state.changePage(3);
    expect(state.page.value).toBe(3);

    await state.refresh();

    // 自动夹回第 2 页（total 11 → 2 页）并重新取数，而不是停在越界空页。
    expect(state.page.value).toBe(2);
    expect(state.rows.value).toEqual([{ id: 2 }]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock).toHaveBeenLastCalledWith({
      keyword: '',
      page: 2,
      pageSize: 10,
      status: '0',
    });
  });

  it('drops stale responses so a slower old request cannot overwrite new data', async () => {
    const first = createDeferred<ListPageData<Row>>();
    const second = createDeferred<ListPageData<Row>>();
    const fetchMock = vi.fn<Fetch>();
    fetchMock
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);

    const state = createState(fetchMock, { immediate: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const searchRequest = state.search();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    second.resolve({ list: [{ id: 2 }], total: 2 });
    await searchRequest;
    expect(state.rows.value).toEqual([{ id: 2 }]);
    expect(state.total.value).toBe(2);
    expect(state.loading.value).toBe(false);

    // 旧请求晚到：不写 rows/total，也不把 loading 重新置为 true/false。
    first.resolve({ list: [{ id: 1 }], total: 1 });
    await flushMicrotasks();
    expect(state.rows.value).toEqual([{ id: 2 }]);
    expect(state.total.value).toBe(2);
    expect(state.loading.value).toBe(false);
  });

  it('ignores in-flight responses once the owning scope is disposed', async () => {
    const response = createDeferred<ListPageData<Row>>();
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockImplementation(() => response.promise);

    const scope = effectScope();
    const state = scope.run(() => createState(fetchMock, { immediate: true }));
    if (!state) throw new Error('useListPage should run inside effectScope');
    expect(state.loading.value).toBe(true);

    // 模拟组件卸载：作用域销毁后在途响应不得再写 rows/total。
    scope.stop();
    response.resolve({ list: [{ id: 1 }], total: 1 });
    await flushMicrotasks();

    expect(state.rows.value).toEqual([]);
    expect(state.total.value).toBe(0);
  });

  it('records error and resets loading while keeping the last successful rows', async () => {
    const failure = createDeferred<ListPageData<Row>>();
    const fetchMock = vi.fn<Fetch>();
    fetchMock
      .mockResolvedValueOnce({ list: [{ id: 1 }], total: 1 })
      .mockImplementationOnce(() => {
        return failure.promise;
      });

    const state = createState(fetchMock, { immediate: true });
    await flushMicrotasks();
    expect(state.rows.value).toEqual([{ id: 1 }]);

    const refreshRequest = state.refresh();
    expect(state.error.value).toBeNull();
    failure.reject(new Error('boom'));
    await refreshRequest;

    expect(state.error.value).toBe('boom');
    expect(state.loading.value).toBe(false);
    expect(state.rows.value).toEqual([{ id: 1 }]);
  });

  it('falls back to a readable message for non-error rejections', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockRejectedValue('network down');
    const state = createState(fetchMock);

    await state.search();

    expect(state.error.value).toBe('network down');
    expect(state.loading.value).toBe(false);
  });
});

describe('useListPage 的页码夹回与 immediate 无关', () => {
  it('immediate 为 false 时同样把越界页码夹回最后一页', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock
      .mockResolvedValueOnce({ list: [{ id: 5 }], total: 10 })
      .mockResolvedValueOnce({ list: [{ id: 1 }], total: 10 });

    // 不自动加载首屏的页面（例如等路由 query 就绪后再取数）也会出现越界页，
    // 夹页逻辑不能依赖 immediate 开关。
    const state = createState(fetchMock);
    expect(fetchMock).not.toHaveBeenCalled();

    await state.changePage(3);

    expect(state.page.value).toBe(1);
    expect(state.rows.value).toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith({
      keyword: '',
      page: 1,
      pageSize: 10,
      status: '0',
    });
  });

  it('夹页递归在 total 为 0 时也能收敛到第 1 页', async () => {
    const fetchMock = vi.fn<Fetch>();
    fetchMock.mockResolvedValue({ list: [], total: 0 });

    const state = createState(fetchMock, { immediate: true });
    await flushMicrotasks();
    await state.changePage(2);

    expect(state.page.value).toBe(1);
    // 第 2 页请求 → 夹回第 1 页再取一次，共 3 次（含首屏），不会无限递归。
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
