import { requestClient } from '@/api/request';

const DELIVERY_BASE_URL = '/admin/verification-deliveries';

/** 投递状态取值，与后端字符串枚举一致。 */
const DeliveryState = {
  Failed: 'failed',
  Pending: 'pending',
  Sent: 'sent',
} as const;

type DeliveryStateType = (typeof DeliveryState)[keyof typeof DeliveryState];

/** 投递通道。 */
const DeliveryChannel = {
  Email: 'email',
  Sms: 'sms',
} as const;

type DeliveryChannelType =
  (typeof DeliveryChannel)[keyof typeof DeliveryChannel];

interface DeliveryRecord {
  challengeId: number;
  challengeStatus: string;
  channel: string;
  createdAt: number;
  finishedAt?: number;
  id: number;
  maskedRecipient: string;
  needsReconciliation: boolean;
  provider: string;
  purpose: string;
  stateConsistent: boolean;
  status: string;
}

interface DeliveryResolution {
  decision: string;
  evidenceReference?: string;
  operator: string;
  providerRequestId?: string;
  reasonCode: string;
  resolvedAt: number;
}

interface DeliveryDetail extends DeliveryRecord {
  attempts: number;
  expiresAt?: number;
  failureKind?: string;
  maxAttempts: number;
  providerRequestId?: string;
  resolution?: DeliveryResolution;
  safeError?: string;
  templateKey?: string;
  updatedAt?: number;
}

interface DeliveryListParams {
  channel?: string;
  page?: number;
  pageSize?: number;
  provider?: string;
  purpose?: string;
  staleOnly?: boolean;
  status?: string;
  timeRange?: number[];
}

interface DeliveryListResult {
  list: DeliveryRecord[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

interface DeliveryResolvePayload {
  decision: 'failed' | 'sent';
  evidenceReference: string;
  id: number;
  providerRequestId?: string;
  reasonCode: string;
}

interface DeliveryResolveResult {
  challengeStatus: string;
  deliveryStatus: string;
  resolution?: DeliveryResolution;
}

interface DeliveryCleanupResult {
  auditId: number;
  challengesDeleted: number;
  cutoffAt: number;
  deliveriesDeleted: number;
  hasMore: boolean;
  replayed: boolean;
  resolutionAuditsRetained: boolean;
  resolutionsPreserved: number;
  throttleRecordsRetained: boolean;
}

const VerificationDeliveryAPI = {
  async getListApi(
    params: DeliveryListParams = {},
  ): Promise<DeliveryListResult> {
    const result = await requestClient.get<Partial<DeliveryListResult>>(
      DELIVERY_BASE_URL,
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

  async getDetailApi(id: number): Promise<DeliveryDetail> {
    return requestClient.get<DeliveryDetail>(`${DELIVERY_BASE_URL}/detail`, {
      params: { id },
    });
  },

  /** 对一条 pending 投递做人工终态判定；原因码必须与判定一致。 */
  async resolveApi(
    payload: DeliveryResolvePayload,
  ): Promise<DeliveryResolveResult> {
    return requestClient.post<DeliveryResolveResult>(
      `${DELIVERY_BASE_URL}/resolve`,
      payload,
    );
  },

  /**
   * 分批清理终态投递。
   *
   * 后端要求 `Idempotency-Key` 请求头（8–64 位字母数字与 `._:-`），
   * 同一个键重复提交会返回 replayed 结果而不是重复删除。
   */
  async cleanupApi(
    limit: number,
    idempotencyKey: string,
  ): Promise<DeliveryCleanupResult> {
    return requestClient.post<DeliveryCleanupResult>(
      `${DELIVERY_BASE_URL}/cleanup`,
      { limit },
      { headers: { 'Idempotency-Key': idempotencyKey } },
    );
  },
};

export default VerificationDeliveryAPI;
export { DeliveryChannel, DeliveryState };
export type {
  DeliveryChannelType,
  DeliveryCleanupResult,
  DeliveryDetail,
  DeliveryListParams,
  DeliveryListResult,
  DeliveryRecord,
  DeliveryResolution,
  DeliveryResolvePayload,
  DeliveryResolveResult,
  DeliveryStateType,
};
