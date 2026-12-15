/**
 * 列表页适配层：同一套 props / 插槽 / 事件契约，按目标组件库各实现一份。
 *
 * 基础产物用 shadcn 控件；templates/<ui>/files/src/components/crud/ 会用对应
 * 组件库重写同名文件，页面代码不需要跟着改。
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
