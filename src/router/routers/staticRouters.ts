import type { RouteRecordRaw } from 'vue-router';

import { applicationRoutes } from './applicationRoutes';

/**
 * 应用基础路由。
 *
 * 后台页面统一作为 BasicLayout 的子路由；登录、异常页等独立页面直接挂在根级。
 */
export const staticRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/basic/index.vue'),
    redirect: '/dashboard/overview',
    meta: {
      title: 'common.home',
      hideInBreadcrumb: true,
      isHide: true,
      requiresAuth: true,
    },
    children: applicationRoutes,
  },
  {
    path: '/auth',
    component: () => import('@/layouts/auth/index.vue'),
    redirect: '/auth/login',
    meta: { guestOnly: true, isHide: true, isHideTab: true },
    children: [
      {
        path: 'login',
        name: 'Login',
        component: () => import('@/views/auth/login/index.vue'),
        meta: {
          title: 'route.login',
          isHide: true,
          isHideTab: true,
        },
      },
      {
        path: 'forgot-password',
        name: 'ForgotPassword',
        component: () => import('@/views/auth/forgot-password/index.vue'),
        meta: {
          title: 'route.forgotPassword',
          isHide: true,
          isHideTab: true,
        },
      },
      {
        path: 'register',
        name: 'Register',
        component: () => import('@/views/auth/register/index.vue'),
        meta: {
          title: 'route.register',
          isHide: true,
          isHideTab: true,
        },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'Exception404',
    component: () => import('@/views/exception/404/index.vue'),
    meta: {
      title: 'route.notFound',
      isHide: true,
      isHideTab: true,
    },
  },
];
