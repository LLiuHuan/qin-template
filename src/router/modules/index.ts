/**
 * 业务路由模块的统一出口。
 *
 * 保持为静态导出，让 Vite 能在生产构建阶段裁剪未启用的示例路由；新增业务
 * 模块时也可以从这里集中导出，避免调用方依赖具体文件位置。
 */
export { dashboardRoute } from './dashboard';
export { dashboardExampleChildren, exampleRoutes } from './examples';
export { operationRoutes } from './operation';
