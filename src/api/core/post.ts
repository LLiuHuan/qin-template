import { requestClient } from '@/api/request';

const POST_BASE_URL = '/admin/post';

/** 岗位实体字段，与后端 q_sys_post 表对齐。 */
interface PostRecord {
  code: string;
  createdAt?: string;
  id: number;
  name: string;
  remark: string;
  sort: number;
  status: number;
  updatedAt?: string;
}

interface PostListParams {
  code?: string;
  name?: string;
  page?: number;
  pageSize?: number;
  status?: number;
}

interface PostListResult {
  list: PostRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

interface PostEditPayload {
  code: string;
  id?: number;
  name: string;
  remark?: string;
  sort?: number;
  status: number;
}

/** 后端状态码：1 启用、2 禁用。 */
const PostStatus = {
  Disabled: 2,
  Enabled: 1,
} as const;

const PostAPI = {
  async getPostListApi(params: PostListParams = {}): Promise<PostListResult> {
    return requestClient.get<PostListResult>(`${POST_BASE_URL}/list`, {
      params,
    });
  },

  async getPostDetailApi(id: number): Promise<PostRecord> {
    return requestClient.get<PostRecord>(`${POST_BASE_URL}/view`, {
      params: { id },
    });
  },

  /** 新增或修改岗位；id 大于 0 时表示修改。 */
  async editPostApi(payload: PostEditPayload): Promise<void> {
    await requestClient.post(`${POST_BASE_URL}/edit`, payload);
  },

  async deletePostApi(id: number): Promise<void> {
    await requestClient.post(`${POST_BASE_URL}/delete`, { id });
  },

  /** 岗位状态接口使用 POST，与角色/用户的 PUT 不同。 */
  async updatePostStatusApi(id: number, status: number): Promise<void> {
    await requestClient.post(`${POST_BASE_URL}/status`, { id, status });
  },

  /** 读取当前最大排序，供新增时给出建议值。 */
  async getPostMaxSortApi(): Promise<number> {
    const result = await requestClient.get<{ sort?: number }>(
      `${POST_BASE_URL}/max-sort`,
    );
    return Number(result?.sort ?? 0);
  },
};

export default PostAPI;
export { PostStatus };
export type { PostEditPayload, PostListParams, PostListResult, PostRecord };
