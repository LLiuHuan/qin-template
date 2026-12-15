/**
 * ant-design-vue 适配层：列表页 schema 渲染组件。
 *
 * 逻辑来自 `@/components/core/data-view` 的 useListSchema，与 UI 无关；
 * 本文件只负责用 ant-design-vue 把检索 schema / 列 schema 渲染出来。
 */
export { default as ListPage } from './list-page.vue';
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
