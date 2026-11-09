import { requestClient } from '@/api/request';

const NOTICE_BASE_URL = '/admin/notices';
const MY_NOTICE_BASE_URL = '/my/notices';

/**
 * 通知公告类型，与后端 consts.NoticeType* 保持一致。
 * Notice kinds, mirroring the backend consts.NoticeType* values.
 */
const NoticeKind = {
  Notify: 1,
  Notice: 2,
  Letter: 3,
} as const;

/**
 * 通知公告启用状态，0 停用、1 启用。
 * Notice enabled state: 0 disabled, 1 enabled.
 */
const NoticeStatus = {
  Disabled: 0,
  Enabled: 1,
} as const;

/** 管理端列表中的一条通知公告摘要。 / One notice summary in the admin list. */
interface NoticeRecord {
  createdAt?: string;
  createdBy?: number;
  id: number;
  readCount: number;
  /** 接收者数量；公告为 0 表示全站。 / Recipient count; 0 means the whole site for announcements. */
  receiverNum: number;
  remark?: string;
  sort: number;
  status: number;
  tag: number;
  title: string;
  type: number;
  updatedAt?: string;
}

/** 管理端列表筛选条件。 / Admin list filters. */
interface NoticeListParams {
  page?: number;
  pageSize?: number;
  /**
   * 后端用指针接收 0，省略该参数才表示「全部状态」。
   * The backend reads status through a pointer, so only omitting it means "all statuses".
   */
  status?: number;
  title?: string;
  /** 0 表示不筛选类型。 / 0 means no kind filter. */
  type?: number;
}

interface NoticeListResult {
  list: NoticeRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

/** 通知公告详情，额外带正文、接收者与已读率。 / Detail with content, recipients, and read rate. */
interface NoticeDetail extends NoticeRecord {
  content: string;
  /** 接收者用户 ID 列表。 / Recipient user IDs. */
  receiver: number[];
  /** 已读率（0–100），公告按全站用户计算。 / Read rate (0–100); announcements use all enabled users. */
  readRate: number;
  updatedBy?: number;
}

/** 新增或修改通知公告的载荷。 / Payload used to create or update a notice. */
interface NoticeEditPayload {
  content: string;
  id?: number;
  /** 仅通知与私信生效；公告会忽略并清空。 / Applies only to notify and letter; announcements ignore it. */
  receiver?: number[];
  remark?: string;
  sort: number;
  status: number;
  tag?: number;
  title: string;
  type: number;
}

/** 收件箱里的一条消息，正文随列表一起返回。 / One inbox message; the list already carries the content. */
interface MyNoticeRecord {
  content: string;
  createdAt?: string;
  createdBy?: number;
  id: number;
  isRead: boolean;
  readAt?: string;
  remark?: string;
  sort: number;
  tag: number;
  title: string;
  type: number;
}

interface MyNoticeListParams {
  /** 只看未读；为 false 时省略该参数。 / Only unread; omitted while false. */
  onlyUnread?: boolean;
  page?: number;
  pageSize?: number;
  /** 0 表示不限类型。 / 0 means every kind. */
  type?: number;
}

interface MyNoticeListResult {
  list: MyNoticeRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

/** 按类型拆分的未读数量汇总。 / Unread counts split by kind. */
interface MyNoticeUnread {
  letterCount: number;
  noticeCount: number;
  notifyCount: number;
  total: number;
}

/** 全部已读的结果。 / Result of the mark-all-read call. */
interface MyNoticeReadAllResult {
  affected: number;
}

const NoticeAPI = {
  /** 分页查询管理端可见的通知公告。 / Page notices visible to administrators. */
  async getListApi(params: NoticeListParams = {}): Promise<NoticeListResult> {
    const result = await requestClient.get<Partial<NoticeListResult>>(
      NOTICE_BASE_URL,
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

  /** 查询一条通知公告详情。 / Load one notice detail. */
  async getDetailApi(id: number): Promise<NoticeDetail> {
    return requestClient.get<NoticeDetail>(`${NOTICE_BASE_URL}/detail`, {
      params: { id },
    });
  },

  /** 新增或修改通知公告，由 `type` 决定类型。 / Create or update a notice; `type` selects the kind. */
  async editApi(payload: NoticeEditPayload): Promise<number> {
    const result = await requestClient.post<{ id?: number }>(
      NOTICE_BASE_URL,
      payload,
    );
    return Number(result?.id ?? 0);
  },

  /** 删除一条通知公告。 / Delete one notice. */
  async deleteApi(id: number): Promise<void> {
    await requestClient.delete(NOTICE_BASE_URL, { data: { id } });
  },

  /** 更新通知公告的启用状态。 / Update the notice enabled state. */
  async updateStatusApi(id: number, status: number): Promise<void> {
    await requestClient.put(`${NOTICE_BASE_URL}/status`, { id, status });
  },

  /** 查询新建时建议使用的排序值。 / Read the suggested sort value for a new notice. */
  async getMaxSortApi(): Promise<number> {
    const result = await requestClient.get<{ sort?: number }>(
      `${NOTICE_BASE_URL}/max-sort`,
    );
    return Number(result?.sort ?? 0);
  },

  /** 分页查询当前登录用户可见的消息。 / Page messages visible to the signed-in user. */
  async getMyListApi(
    params: MyNoticeListParams = {},
  ): Promise<MyNoticeListResult> {
    const result = await requestClient.get<Partial<MyNoticeListResult>>(
      MY_NOTICE_BASE_URL,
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

  /** 查询当前登录用户的未读数量汇总。 / Read the unread summary of the signed-in user. */
  async getMyUnreadApi(): Promise<MyNoticeUnread> {
    const result = await requestClient.get<Partial<MyNoticeUnread>>(
      `${MY_NOTICE_BASE_URL}/unread`,
    );
    return {
      letterCount: Number(result?.letterCount ?? 0),
      noticeCount: Number(result?.noticeCount ?? 0),
      notifyCount: Number(result?.notifyCount ?? 0),
      total: Number(result?.total ?? 0),
    };
  },

  /** 把一条消息标记为已读；重复调用幂等。 / Mark one message as read; the call is idempotent. */
  async markReadApi(id: number): Promise<void> {
    await requestClient.post(`${MY_NOTICE_BASE_URL}/read`, { id });
  },

  /** 把某一类型的消息全部标记为已读，0 表示全部。 / Mark a whole kind as read; 0 means every kind. */
  async markAllReadApi(type = 0): Promise<MyNoticeReadAllResult> {
    const result = await requestClient.post<Partial<MyNoticeReadAllResult>>(
      `${MY_NOTICE_BASE_URL}/read-all`,
      { type },
    );
    return { affected: Number(result?.affected ?? 0) };
  },
};

export default NoticeAPI;
export { NoticeKind, NoticeStatus };
export type {
  MyNoticeListParams,
  MyNoticeListResult,
  MyNoticeReadAllResult,
  MyNoticeRecord,
  MyNoticeUnread,
  NoticeDetail,
  NoticeEditPayload,
  NoticeListParams,
  NoticeListResult,
  NoticeRecord,
};
