import type { RouteRecordRaw } from 'vue-router';

/**
 * 静态路由：应用启动时立即注册，不依赖用户权限接口。
 *
 * 后台业务页面统一动态挂载到 `BasicLayout`；认证页和异常页保持根级独立，
 * 确保权限初始化失败时仍然有稳定的承载页面。
 */
export const staticRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'BasicLayout',
    component: () => import('@/layouts/basic/index.vue'),
    redirect: '/dashboard/overview',
    meta: {
      title: 'common.home',
      hideInBreadcrumb: true,
      isHide: true,
    },
    children: [
      {
        // 个人中心属于每个登录账号，因此静态注册；它不出现在侧边菜单里，
        // 只通过用户菜单进入，避免被权限过滤误伤。
        path: 'account/profile',
        name: 'AccountProfile',
        component: () => import('@/views/account/profile/index.vue'),
        meta: {
          title: 'route.accountProfile',
          icon: 'lucide:user-round',
          isHide: true,
        },
      },
    ],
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
    path: '/exception/403',
    name: 'Exception403',
    component: () => import('@/views/exception/403/index.vue'),
    meta: {
      title: 'route.forbidden',
      ignoreAccess: true,
      isHide: true,
      isHideTab: true,
    },
  },
  {
    path: '/exception/500',
    name: 'Exception500',
    component: () => import('@/views/exception/500/index.vue'),
    meta: {
      title: 'route.serverError',
      ignoreAccess: true,
      isHide: true,
      isHideTab: true,
    },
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
