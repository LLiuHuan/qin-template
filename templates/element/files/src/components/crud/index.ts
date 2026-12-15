/**
 * element-plus 适配层：列表页 CRUD 语义组件。
 *
 * 逻辑层 `useListPage` / `useListSchema`（`@/components/core/data-view`、`@/composables/use-list-page`）
 * 与 UI 无关，可直接复用；本目录只替换「检索区容器 / 工具栏 / 整页 schema 渲染」的实现，
 * 契约与核心层、其他组件库产物一致，页面代码换库时不用改。
 */
export { default as ListPage } from './list-page.vue';
export { default as QueryPanel } from './query-panel.vue';
export { default as TableToolbar } from './table-toolbar.vue';
export type {
  ListColumn,
  ListColumnType,
  ListDensity,
  ListFetchExtra,
  ListOption,
  ListPageData,
  ListPaginationConfig,
  ListPaginationItem,
  ListSearchField,
  ListSearchFieldType,
  ListSort,
  ListTableAppearance,
  ListTone,
  ListToolbarAction,
} from '@/components/core/data-view';
