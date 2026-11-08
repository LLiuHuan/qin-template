import { requestClient } from '@/api/request';

const CONFIG_BASE_URL = '/admin/config';

/**
 * 可管理的配置分组。
 *
 * 后端按 `group` 从数据库读取已声明的键，返回 `{ list: { key: value } }`，
 * 不返回类型与标签元数据；分组清单本身也不来自接口，因此在这里固定声明。
 * `pay` 分组属于已排除的支付范围，不提供入口。
 */
const ConfigGroup = {
  Basic: 'basic',
  Geo: 'geo',
  Login: 'login',
  Sms: 'sms',
  Smtp: 'smtp',
  Upload: 'upload',
  Wechat: 'wechat',
} as const;

type ConfigGroupType = (typeof ConfigGroup)[keyof typeof ConfigGroup];

const ConfigGroupLabel: Record<ConfigGroupType, string> = {
  basic: 'systemConfig.groupBasic',
  geo: 'systemConfig.groupGeo',
  login: 'systemConfig.groupLogin',
  sms: 'systemConfig.groupSms',
  smtp: 'systemConfig.groupSmtp',
  upload: 'systemConfig.groupUpload',
  wechat: 'systemConfig.groupWechat',
};

/**
 * 需要在界面上以密码框呈现的敏感键，与后端 consts.configSecretFields 对齐。
 *
 * 后端在演示环境会对这些键返回掩码占位；这里同时保证非演示环境不把明文展示在表单里。
 * 保存时只提交用户实际改动过的键，因此不会把占位符或旧明文写回运行配置。
 */
const SecretConfigKeys = new Set([
  'geoAmapWebKey',
  'officialAccountAppSecret',
  'officialAccountEncodingAESKey',
  'officialAccountToken',
  'openPlatformAppSecret',
  'openPlatformEncodingAESKey',
  'openPlatformToken',
  'smsAliYunAccessKeyID',
  'smsAliYunAccessKeySecret',
  'smsTencentSecretId',
  'smsTencentSecretKey',
  'smtpPass',
  'smtpUser',
  'uploadCosSecretId',
  'uploadCosSecretKey',
  'uploadMinioAccessKey',
  'uploadMinioSecretKey',
  'uploadOssSecretId',
  'uploadOssSecretKey',
  'uploadQiNiuAccessKey',
  'uploadQiNiuSecretKey',
  'uploadUCloudPrivateKey',
  'uploadUCloudPublicKey',
]);

type ConfigValues = Record<string, unknown>;

const ConfigAPI = {
  /** 读取一个分组的已声明配置项。 */
  async getConfigGroupApi(group: ConfigGroupType): Promise<ConfigValues> {
    const result = await requestClient.get<{ list?: ConfigValues }>(
      `${CONFIG_BASE_URL}/get`,
      { params: { group } },
    );
    return result?.list ?? {};
  },

  /** 更新一个分组中已声明的配置项；未声明的键会被后端拒绝。 */
  async updateConfigGroupApi(
    group: ConfigGroupType,
    list: ConfigValues,
  ): Promise<void> {
    await requestClient.post(`${CONFIG_BASE_URL}/update`, { group, list });
  },
};

export default ConfigAPI;
export { ConfigGroup, ConfigGroupLabel, SecretConfigKeys };
export type { ConfigGroupType, ConfigValues };
