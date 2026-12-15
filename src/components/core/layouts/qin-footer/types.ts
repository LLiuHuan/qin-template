import { resolveSafeHref } from '@/utils/common/url';
import type { CopyrightType } from '@/utils/preference/workspace';

/**
 * 页脚版权信息。
 *
 * 只描述展示所需字段，是否显示、数据来源由布局层从偏好推导；字段为空时页脚
 * 不渲染对应片段（例如未备案时不会出现分隔点）。
 */
interface FooterCopyright {
  /** 版权主体名称。 */
  companyName: string;
  /** 版权主体链接；为空时名称按纯文本渲染。 */
  companySiteLink?: string;
  /** 版权年份。 */
  date: string;
  /** 备案号；为空时不渲染备案片段。 */
  icp?: string;
  /** 备案号链接；为空时使用 `icpHrefFallback`。 */
  icpLink?: string;
}

/** 备案号缺省链接：工信部备案查询首页。 */
const ICP_HREF_FALLBACK = 'https://beian.miit.gov.cn/';

/**
 * 外链只允许 http(s) 绝对地址。
 *
 * 公共实现已抽到 `@/utils/common/url`，这里 re-export 保持页脚既有导入方
 * （layout 与测试）无需改动；协议白名单本身只维护一份，避免各处校验漂移。
 */
export { resolveSafeHref } from '@/utils/common/url';

/** 备案号未配置链接时回退到工信部备案查询首页，避免渲染成死链或空 href。 */
function resolveIcpHref(icpLink?: string): string {
  return resolveSafeHref(icpLink) ?? ICP_HREF_FALLBACK;
}

/**
 * 把偏好里的版权配置收敛成页脚展示模型。
 *
 * 关闭版权时返回 `null`，由页脚回退到默认文案；空字符串统一转成 `undefined`，
 * 让渲染层只判断「有没有值」，不在模板里重复写空串判断。
 */
function buildFooterCopyright(
  copyright: CopyrightType,
): FooterCopyright | null {
  if (!copyright.enable) return null;
  return {
    companyName: copyright.companyName,
    companySiteLink: copyright.companySiteLink || undefined,
    date: copyright.date,
    icp: copyright.icp || undefined,
    icpLink: copyright.icpLink || undefined,
  };
}

export { buildFooterCopyright, ICP_HREF_FALLBACK, resolveIcpHref };
export type { FooterCopyright };
