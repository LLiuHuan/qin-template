import { requestClient } from '@/api/request';

const PERMISSION_URL = '/admin/permissions';
const GROUP_URL = '/admin/permission-groups';
const BINDING_URL = '/admin/permission-group-bindings';
const SUBJECT_PERMISSION_URL = '/admin/subject-permissions';

/** 权限池条目；权限池由迁移与路由元数据维护，管理端不可任意新增权限码。 */
interface PermissionPoolItem {
  description: string;
  id: number;
  permission: string;
  status: number;
}

/** 权限组同时给出直接权限和按父链继承后的有效权限。 */
interface PermissionGroupRecord {
  children?: PermissionGroupRecord[];
  createdAt: number;
  createdBy: string;
  description: string;
  directPermissions: string[];
  effectivePermissions: string[];
  groupCode: string;
  groupName: string;
  id: number;
  parentId: number;
  priority: number;
  status: number;
  updatedAt: number;
  updatedBy: string;
}

interface PermissionGroupCreatePayload {
  description?: string;
  groupCode: string;
  groupName: string;
  parentId: number;
  permissionCodes: string[];
  priority: number;
  status: number;
}

interface PermissionGroupUpdatePayload {
  description?: string;
  groupName: string;
  id: number;
  parentId: number;
  permissionCodes: string[];
  priority: number;
  status: number;
}

/** 主体类型：user、role 或 dept。 */
type SubjectType = 'dept' | 'role' | 'user';

interface PermissionGroupBinding {
  expireAt: number;
  groupId: number;
}

interface PermissionGroupBindings {
  bindings: PermissionGroupBinding[];
  subjectId: number;
  subjectType: SubjectType;
}

/** 主体直接权限；deny 在多主体组合中优先于任意 allow。 */
interface SubjectPermission {
  effect: 'allow' | 'deny';
  expireAt: number;
  permission: string;
}

interface SubjectPermissions {
  permissions: SubjectPermission[];
  subjectId: number;
  subjectType: SubjectType;
}

const PermissionAPI = {
  /** 读取权限池，包含已停用条目，便于识别历史引用。 */
  async getPermissionPoolApi(): Promise<PermissionPoolItem[]> {
    const result = await requestClient.get<{ list?: PermissionPoolItem[] }>(
      PERMISSION_URL,
    );
    return result?.list ?? [];
  },

  /** 读取完整权限组树。 */
  async getPermissionGroupsApi(): Promise<PermissionGroupRecord[]> {
    const result = await requestClient.get<{ list?: PermissionGroupRecord[] }>(
      GROUP_URL,
    );
    return result?.list ?? [];
  },

  async getPermissionGroupDetailApi(
    id: number,
  ): Promise<PermissionGroupRecord> {
    return requestClient.get<PermissionGroupRecord>(`${GROUP_URL}/detail`, {
      params: { id },
    });
  },

  async createPermissionGroupApi(
    payload: PermissionGroupCreatePayload,
  ): Promise<number> {
    const result = await requestClient.post<{ id?: number }>(
      GROUP_URL,
      payload,
    );
    return result?.id ?? 0;
  },

  async updatePermissionGroupApi(
    payload: PermissionGroupUpdatePayload,
  ): Promise<void> {
    await requestClient.put(GROUP_URL, payload);
  },

  /** 删除权限组；存在子组或主体绑定时服务端会拒绝。 */
  async deletePermissionGroupApi(id: number): Promise<void> {
    await requestClient.delete(GROUP_URL, { params: { id } });
  },

  async getPermissionGroupBindingsApi(
    subjectType: SubjectType,
    subjectId: number,
  ): Promise<PermissionGroupBindings> {
    return requestClient.get<PermissionGroupBindings>(BINDING_URL, {
      params: { subjectId, subjectType },
    });
  },

  /** 完整替换主体绑定；空数组表示清空。 */
  async replacePermissionGroupBindingsApi(
    subjectType: SubjectType,
    subjectId: number,
    bindings: PermissionGroupBinding[],
  ): Promise<void> {
    await requestClient.put(BINDING_URL, {
      bindings,
      subjectId,
      subjectType,
    });
  },

  async getSubjectPermissionsApi(
    subjectType: SubjectType,
    subjectId: number,
  ): Promise<SubjectPermissions> {
    return requestClient.get<SubjectPermissions>(SUBJECT_PERMISSION_URL, {
      params: { subjectId, subjectType },
    });
  },

  /** 完整替换主体直接权限；空数组表示清空。 */
  async replaceSubjectPermissionsApi(
    subjectType: SubjectType,
    subjectId: number,
    permissions: SubjectPermission[],
  ): Promise<void> {
    await requestClient.put(SUBJECT_PERMISSION_URL, {
      permissions,
      subjectId,
      subjectType,
    });
  },
};

export default PermissionAPI;
export type {
  PermissionGroupBinding,
  PermissionGroupBindings,
  PermissionGroupCreatePayload,
  PermissionGroupRecord,
  PermissionGroupUpdatePayload,
  PermissionPoolItem,
  SubjectPermission,
  SubjectPermissions,
  SubjectType,
};
