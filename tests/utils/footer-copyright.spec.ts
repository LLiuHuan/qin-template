import { describe, expect, it } from 'vitest';

import {
  buildFooterCopyright,
  ICP_HREF_FALLBACK,
  resolveIcpHref,
  resolveSafeHref,
} from '@/components/core/layouts/qin-footer/types';
import { CopyrightDefaults } from '@/utils/preference';

describe('buildFooterCopyright', () => {
  it('关闭版权时返回 null，页脚不显示任何文案', () => {
    expect(buildFooterCopyright({ ...CopyrightDefaults, enable: false })).toBe(
      null,
    );
  });

  it('空链接与空备案号转成 undefined，渲染层只判断有没有值', () => {
    const copyright = buildFooterCopyright({
      companyName: 'Qin Admin',
      companySiteLink: '',
      date: '2026',
      enable: true,
      icp: '',
      icpLink: '',
      settingShow: true,
    });

    expect(copyright).toEqual({
      companyName: 'Qin Admin',
      companySiteLink: undefined,
      date: '2026',
      icp: undefined,
      icpLink: undefined,
    });
  });

  it('保留已配置的主体链接与备案信息', () => {
    const copyright = buildFooterCopyright({
      companyName: '某某科技有限公司',
      companySiteLink: 'https://example.com',
      date: '2026',
      enable: true,
      icp: '京ICP备2021000000号-1',
      icpLink: 'https://beian.miit.gov.cn/',
      settingShow: true,
    });

    expect(copyright).toMatchObject({
      companyName: '某某科技有限公司',
      companySiteLink: 'https://example.com',
      icp: '京ICP备2021000000号-1',
      icpLink: 'https://beian.miit.gov.cn/',
    });
  });
});

describe('resolveIcpHref', () => {
  it('未配置备案链接时回退到工信部备案查询首页', () => {
    expect(resolveIcpHref()).toBe(ICP_HREF_FALLBACK);
    expect(resolveIcpHref('')).toBe(ICP_HREF_FALLBACK);
  });

  it('配置了备案链接时按配置渲染', () => {
    expect(resolveIcpHref('https://beian.example.com/')).toBe(
      'https://beian.example.com/',
    );
  });
});

describe('resolveSafeHref', () => {
  it('只放行 http(s) 绝对地址', () => {
    expect(resolveSafeHref('https://example.com')).toBe('https://example.com/');
    expect(resolveSafeHref('http://example.com/path')).toBe(
      'http://example.com/path',
    );
  });

  it('javascript: 等危险协议与相对地址按无链接处理', () => {
    expect(resolveSafeHref('javascript:alert(1)')).toBeUndefined();
    expect(resolveSafeHref('/relative')).toBeUndefined();
    expect(resolveSafeHref('not a url')).toBeUndefined();
  });

  it('备案链接非法时回退到工信部首页', () => {
    expect(resolveIcpHref('javascript:alert(1)')).toBe(ICP_HREF_FALLBACK);
  });
});
