import { describe, expect, it } from 'vitest';

import {
  DEFAULT_IFRAME_SANDBOX,
  IFRAME_SANDBOX_WHITELIST,
  normalizeIframeUrl,
  resolveIframeSandbox,
} from '@/utils/router/iframe';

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

describe('resolveIframeSandbox', () => {
  it('默认 sandbox 不含 allow-same-origin 与 popups-to-escape', () => {
    expect(DEFAULT_IFRAME_SANDBOX).not.toContain('allow-same-origin');
    expect(DEFAULT_IFRAME_SANDBOX).not.toContain(
      'allow-popups-to-escape-sandbox',
    );
    expect(DEFAULT_IFRAME_SANDBOX).not.toContain('allow-top-navigation');
    expect(resolveIframeSandbox(undefined, 'https://cdn.example.com/a')).toBe(
      DEFAULT_IFRAME_SANDBOX,
    );
  });

  it('逐 token 过滤后端 sandbox，白名单外的危险能力被丢弃', () => {
    const sandbox = resolveIframeSandbox(
      'allow-same-origin allow-scripts allow-top-navigation allow-popups-to-escape-sandbox allow-forms',
      'https://cdn.example.com/a',
      'https://admin.example.com',
    );
    expect(sandbox).toBe('allow-forms allow-scripts');
  });

  it('白名单按固定顺序输出，便于比较', () => {
    expect(
      resolveIframeSandbox(
        'allow-scripts allow-downloads allow-forms',
        'https://cdn.example.com/a',
        'https://admin.example.com',
      ),
    ).toBe('allow-downloads allow-forms allow-scripts');
  });

  it('同源地址强制去掉 allow-scripts', () => {
    expect(
      resolveIframeSandbox(
        'allow-scripts allow-same-origin allow-forms',
        '/docs/index.html',
        'https://admin.example.com',
      ),
    ).toBe('allow-forms');
    expect(
      resolveIframeSandbox(
        'allow-scripts',
        'https://admin.example.com/docs',
        'https://admin.example.com',
      ),
    ).toBe('');
  });

  it('跨域地址保留 allow-scripts', () => {
    expect(
      resolveIframeSandbox(
        'allow-scripts allow-forms',
        'https://cdn.example.com/a',
        'https://admin.example.com',
      ),
    ).toBe('allow-forms allow-scripts');
  });

  it('显式空串与全部非法 token 都回落到最严格隔离', () => {
    expect(
      resolveIframeSandbox('', 'https://cdn.example.com/a', undefined),
    ).toBe('');
    expect(
      resolveIframeSandbox(
        'allow-same-origin allow-top-navigation',
        'https://cdn.example.com/a',
        'https://admin.example.com',
      ),
    ).toBe('');
  });

  it('白名单常量本身不包含同源与逃逸类 token', () => {
    expect(IFRAME_SANDBOX_WHITELIST).not.toContain('allow-same-origin');
    expect(IFRAME_SANDBOX_WHITELIST).not.toContain(
      'allow-popups-to-escape-sandbox',
    );
    expect(IFRAME_SANDBOX_WHITELIST).not.toContain('allow-top-navigation');
  });
});
