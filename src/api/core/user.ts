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

/**
 * 本人资料的写载荷白名单，与后端 sysin.UserUpdateProfileInp 对齐。
 * 这些端点不加 `/admin` 前缀：它们只作用于当前登录身份，服务端不接受用户 ID。
 */
interface ProfileUpdatePayload {
  address?: string;
  avatar?: string;
  gender: number;
  nickName?: string;
}

/** 本人改密载荷；后端只接受旧密码与新密码，不接受目标用户 ID。 */
interface PasswordUpdatePayload {
  newPassword: string;
  oldPassword: string;
}

const UserAPI = {
  async getUserInfoApi(): Promise<UserInfo> {
    const result = await requestClient.get<unknown>('/user/info');
    return normalizeUserInfo(result);
  },

  /** 更新当前登录用户的本人资料；服务端从认证上下文取用户 ID。 */
  async updateProfileApi(payload: ProfileUpdatePayload): Promise<void> {
    await requestClient.put('/user/profile', payload);
  },

  /** 修改当前登录用户的密码；服务端会校验旧密码。 */
  async updatePasswordApi(payload: PasswordUpdatePayload): Promise<void> {
    await requestClient.put('/user/pwd/update', payload);
  },
};

const USER_BASE_URL = '/admin/user';

/**
 * 用户管理记录，与后端 sysin.UserListModel 对齐。
 * 后端只返回白名单字段，响应中不含密码与盐。
 */
interface UserRecord {
  address: string;
  avatar: string;
  createdAt: number;
  createdBy: string;
  deptIds: number[];
  deptNames: string[];
  email: string;
  gender: number;
  id: number;
  lastActiveAt: number;
  mobile: string;
  nickName: string;
  pwdUpdateAt: number;
  remark: string;
  roleIds: number[];
  roleNames: string[];
  status: number;
  updatedAt: number;
  updatedBy: string;
  userName: string;
}

interface UserListParams {
  deptId?: number;
  mobile?: string;
  nickName?: string;
  page?: number;
  pageSize?: number;
  roleId?: number;
  status?: number;
  username?: string;
}

interface UserListResult {
  list: UserRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

/** 用户可选下拉记录，来自 `/admin/user/option`。 */
interface UserOptionRecord {
  avatar: string;
  label: string;
  username: string;
  value: number;
}

/**
 * 用户写载荷白名单，与后端 sysin.UserEditInp 对齐。
 * `roleIds` / `deptIds` 是唯一被接受的批量关系字段；兼容用的单值字段不再提交。
 *
 * 后端两条硬约束必须由调用方遵守：
 * 1. 修改已有用户（id > 0）时 `status` 必须等于当前值，状态变更只能走 `/admin/user/status`；
 *    新建时 `status` 必须显式传入 1 或 2。
 * 2. 修改已有用户时 `password` 必须留空，密码变更只能走 `/admin/user/pwd/reset`。
 */
interface UserEditPayload {
  address?: string;
  avatar?: string;
  deptIds: number[];
  email?: string;
  gender: number;
  id?: number;
  mobile?: string;
  nickName: string;
  /** 仅新增时使用；修改时必须省略。 */
  password?: string;
  remark?: string;
  roleIds: number[];
  status: number;
  username: string;
}

/** 后端状态码：1 启用、2 禁用。 */
const UserStatus = {
  Disabled: 2,
  Enabled: 1,
} as const;

/** 性别取值，与后端校验范围一致。 */
const UserGender = {
  Female: 2,
  Male: 1,
  Unknown: 0,
} as const;

const UserManageAPI = {
  /** 查询分页用户列表。 */
  async getUserListApi(params: UserListParams = {}): Promise<UserListResult> {
    const result = await requestClient.get<Partial<UserListResult>>(
      `${USER_BASE_URL}/list`,
      { params },
    );
    return {
      list: result?.list ?? [],
      page: result?.page ?? 1,
      pageCount: result?.pageCount ?? 0,
      pageSize: result?.pageSize ?? params.pageSize ?? 10,
      totalCount: result?.totalCount ?? 0,
    };
  },

  async getUserDetailApi(id: number): Promise<UserRecord> {
    return requestClient.get<UserRecord>(`${USER_BASE_URL}/view`, {
      params: { id },
    });
  },

  /** 新增或修改用户；id 大于 0 时表示修改。 */
  async editUserApi(payload: UserEditPayload): Promise<void> {
    await requestClient.post(`${USER_BASE_URL}/edit`, payload);
  },

  /** 删除接口使用 DELETE 且把用户 ID 放在请求体里。 */
  async deleteUserApi(id: number): Promise<void> {
    await requestClient.delete(`${USER_BASE_URL}/delete`, { data: { id } });
  },

  async updateUserStatusApi(id: number, status: number): Promise<void> {
    await requestClient.put(`${USER_BASE_URL}/status`, { id, status });
  },

  /** 管理员重置指定用户密码。 */
  async resetUserPasswordApi(id: number, password: string): Promise<void> {
    await requestClient.put(`${USER_BASE_URL}/pwd/reset`, { id, password });
  },

  /** 获取可选的启用后台用户选项。 */
  async getUserOptionsApi(): Promise<UserOptionRecord[]> {
    const result = await requestClient.get<UserOptionRecord[] | null>(
      `${USER_BASE_URL}/option`,
    );
    return result ?? [];
  },
};

export default UserAPI;
export { UserGender, UserManageAPI, UserStatus };
export type {
  PasswordUpdatePayload,
  ProfileUpdatePayload,
  UserEditPayload,
  UserInfo,
  UserListParams,
  UserListResult,
  UserOptionRecord,
  UserRecord,
};
