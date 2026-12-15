import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: { serverError: 'Service unavailable' },
  exception: {
    backToLogin: 'Back to sign in',
    retry: 'Try again',
    serverErrorDescription:
      'User or menu data cannot be loaded right now. Please try again later.',
    serverErrorInternalDescription:
      'App initialization failed before any server response was received. Please refresh and try again.',
    serverErrorInternalHint:
      'This usually comes from the frontend itself (for example a route or configuration conflict) and is unrelated to whether the backend is running. If it persists after a refresh, report the browser console error to an administrator.',
    serverErrorNetworkDescription:
      'The server cannot be reached. Please make sure the backend is running and try again.',
    serverErrorNetworkHint:
      'This is not necessarily a browser cache problem: a stopped backend, a taken port or an unready dev proxy all lead here.',
    serverErrorTitle: 'Service temporarily unavailable',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
