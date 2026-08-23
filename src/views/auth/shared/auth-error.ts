import { AuthRequestError } from '@/api/core/auth';
import { $t } from '@/locales';

/** 将认证适配器错误转换为当前语言的用户提示。 */
export function resolveAuthError(error: unknown): string {
  if (error instanceof AuthRequestError) {
    return $t(`auth.error.${error.code}`, { status: error.status ?? '' });
  }
  return error instanceof Error ? error.message : $t('auth.failed');
}
