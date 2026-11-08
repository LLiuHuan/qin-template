import { requestClient } from '@/api/request';

const MESSAGE_LOG_BASE_URL = '/admin/message-logs';

/** 发送渠道；两个渠道的列表/详情/删除是各自独立的端点。 */
const MessageChannel = {
  Email: 'emails',
  Sms: 'sms',
} as const;

type MessageChannelType = (typeof MessageChannel)[keyof typeof MessageChannel];

/** 验证状态，与后端实体注释一致：1 未验证、2 已验证。 */
const DeliveryStatus = {
  Unverified: 1,
  Verified: 2,
} as const;

/** 发送记录摘要；两个渠道共用同一形状，不包含验证码。 */
interface DeliveryLogRecord {
  attempts: number;
  createdAt?: string;
  event: string;
  id: number;
  ip: string;
  recipient: string;
  status: number;
  updatedAt?: string;
}

/** 邮件详情额外返回脱敏正文；短信详情只有摘要，不返回正文与验证码。 */
interface DeliveryLogDetail extends DeliveryLogRecord {
  content?: string;
}

interface DeliveryLogListParams {
  event?: string;
  ip?: string;
  page?: number;
  pageSize?: number;
  recipient?: string;
  /**
   * 验证状态：1 未验证、2 已验证。
   *
   * 后端使用指针字段并校验取值范围，**传 0 会被拒绝**（不是「不筛选」），
   * 因此「全部状态」必须省略该参数。
   */
  status?: number;
}

interface DeliveryLogListResult {
  list: DeliveryLogRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

const MessageLogAPI = {
  async getDeliveryLogsApi(
    channel: MessageChannelType,
    params: DeliveryLogListParams = {},
  ): Promise<DeliveryLogListResult> {
    const result = await requestClient.get<Partial<DeliveryLogListResult>>(
      `${MESSAGE_LOG_BASE_URL}/${channel}`,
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

  async getDeliveryLogDetailApi(
    channel: MessageChannelType,
    id: number,
  ): Promise<DeliveryLogDetail> {
    return requestClient.get<DeliveryLogDetail>(
      `${MESSAGE_LOG_BASE_URL}/${channel}/detail`,
      { params: { id } },
    );
  },

  /** 精确删除一条记录；后端只接受单个 ID，不提供批量删除。 */
  async deleteDeliveryLogApi(
    channel: MessageChannelType,
    id: number,
  ): Promise<void> {
    await requestClient.delete(`${MESSAGE_LOG_BASE_URL}/${channel}`, {
      data: { id },
    });
  },
};

export default MessageLogAPI;
export { DeliveryStatus, MessageChannel };
export type {
  DeliveryLogDetail,
  DeliveryLogListParams,
  DeliveryLogListResult,
  DeliveryLogRecord,
  MessageChannelType,
};
