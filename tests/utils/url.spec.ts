import { describe, expect, it } from 'vitest';

import { resolveSafeHref } from '@/utils/common/url';

describe('resolveSafeHref', () => {
  it.each([
    ['https://example.com', 'https://example.com/'],
    ['http://example.com/path?q=1#hash', 'http://example.com/path?q=1#hash'],
    ['HTTPS://Example.COM/Docs', 'https://example.com/Docs'],
  ])('放行 http(s) 绝对地址并规范化 %s', (input, expected) => {
    expect(resolveSafeHref(input)).toBe(expected);
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '/relative/path',
    '../relative',
    'relative/path',
    '//example.com/path',
    'not a url',
    '   ',
  ])('拒绝危险协议或非绝对地址 %s', (input) => {
    expect(resolveSafeHref(input)).toBeUndefined();
  });

  it('空值直接返回 undefined', () => {
    expect(resolveSafeHref()).toBeUndefined();
    expect(resolveSafeHref('')).toBeUndefined();
  });
});
