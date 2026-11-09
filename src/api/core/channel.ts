import { requestClient } from '@/api/request';

const CHANNEL_BASE_URL = '/admin/channels';

/** 单个通道的就绪状态；problems 只列字段级缺口，不会回显密钥。 */
interface ChannelProbeItem {
  channel: 'EMAIL' | 'SMS';
  driver: string;
  problems: string[];
  ready: boolean;
}

interface ChannelTestEmailResult {
  deliveredAt: number;
  maskedRecipient: string;
}

interface ChannelTestSmsResult {
  accepted: boolean;
  deliveredAt: number;
  maskedRecipient: string;
}

const ChannelAPI = {
  /** 检查邮件与短信通道的配置就绪状态，不发起真实投递。 */
  async probeApi(): Promise<ChannelProbeItem[]> {
    const result = await requestClient.get<{ items?: ChannelProbeItem[] }>(
      `${CHANNEL_BASE_URL}/probe`,
    );
    return result?.items ?? [];
  },

  /** 向显式收件人发送测试邮件；不会退化为当前登录用户。 */
  async sendTestEmailApi(to: string): Promise<ChannelTestEmailResult> {
    return requestClient.post<ChannelTestEmailResult>(
      `${CHANNEL_BASE_URL}/email/test`,
      { to },
    );
  },

  /** 向显式手机号发送测试短信。 */
  async sendTestSmsApi(mobile: string): Promise<ChannelTestSmsResult> {
    return requestClient.post<ChannelTestSmsResult>(
      `${CHANNEL_BASE_URL}/sms/test`,
      { mobile },
    );
  },
};

export default ChannelAPI;
export type { ChannelProbeItem, ChannelTestEmailResult, ChannelTestSmsResult };
