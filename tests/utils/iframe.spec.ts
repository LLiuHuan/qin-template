import { describe, expect, it } from 'vitest';

import { normalizeIframeUrl } from '@/utils/router/iframe';

describe('normalizeIframeUrl', () => {
  it.each([
    ['/docs/index.html', '/docs/index.html'],
    ['https://example.com/path?q=1', 'https://example.com/path?q=1'],
    ['http://example.com', 'http://example.com/'],
  ])('规范化受支持的地址 %s', (input, expected) => {
    expect(normalizeIframeUrl(input)).toBe(expected);
  });

  it.each([
    '',
    ' https://example.com',
    '//example.com',
    String.raw`/docs\index.html`,
    'javascript:alert(1)',
    'data:text/html,unsafe',
    'relative/path',
    null,
    1,
  ])('拒绝不安全或格式错误的地址 %s', (input) => {
    expect(() => normalizeIframeUrl(input)).toThrow(/iframe|protocol/iu);
  });

  it('保留未配置状态', () => {
    expect(normalizeIframeUrl(undefined)).toBeUndefined();
  });
});
