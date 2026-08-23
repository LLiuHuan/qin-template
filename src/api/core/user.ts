import { requestClient } from '@/api/request';
import { normalizeInternalRoute } from '@/utils/router/navigation';
import { AuthRequestError } from './auth';

interface UserInfo {
  avatar?: string;
  description?: string;
  email?: string;
  homePath?: string;
  id: string;
  name: string;
  roles?: string[];
}

function readText(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function normalizeUserInfo(value: unknown): UserInfo {
  if (typeof value !== 'object' || value === null) {
    throw new AuthRequestError('invalidResponse');
  }
  const record = value as Record<string, unknown>;
  const id = readText(record.id) ?? readText(record.userId);
  const name =
    readText(record.name) ??
    readText(record.realName) ??
    readText(record.username);
  if (!id || !name) throw new AuthRequestError('invalidResponse');

  const roles = Array.isArray(record.roles)
    ? [...new Set(record.roles.flatMap((role) => readText(role) ?? []))]
    : undefined;

  return {
    avatar: readText(record.avatar),
    description: readText(record.description),
    email: readText(record.email),
    homePath: normalizeInternalRoute(readText(record.homePath)),
    id,
    name,
    roles,
  };
}

const UserAPI = {
  async getUserInfoApi(): Promise<UserInfo> {
    const result = await requestClient.get<unknown>('/user/info');
    return normalizeUserInfo(result);
  },
};

export default UserAPI;
export type { UserInfo };
