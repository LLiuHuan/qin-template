import type { ApplicationErrorEvent } from '@/utils/error-reporter';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  configureErrorReporter,
  reportApplicationError,
} from '@/utils/error-reporter';

afterEach(() => {
  configureErrorReporter();
});

describe('reportApplicationError', () => {
  it('统一脱敏错误和上下文中的凭证', () => {
    const report = vi.fn<(event: ApplicationErrorEvent) => void>();
    configureErrorReporter({
      adapter: { report },
      getContext: () => ({ authorization: 'Bearer shared-secret' }),
    });

    reportApplicationError(
      new Error('request failed: Bearer error-secret?token=query-secret'),
      {
        context: {
          nested: { url: '/path?api_key=context-secret' },
          password: 'plain-secret',
        },
        source: 'bootstrap',
      },
    );

    const event = report.mock.calls[0]?.[0];
    expect(event?.error.message).not.toContain('error-secret');
    expect(event?.error.message).not.toContain('query-secret');
    expect(event?.context?.authorization).toBe('[REDACTED]');
    expect(event?.context?.password).toBe('[REDACTED]');
    expect(event?.context?.nested).toEqual({
      url: '/path?api_key=[REDACTED]',
    });
  });

  it('短时间重复错误只上报一次', () => {
    const report = vi.fn();
    configureErrorReporter({ adapter: { report } });
    const error = new Error('deduplicate-this-error');

    reportApplicationError(error, { source: 'router' });
    reportApplicationError(error, { source: 'router' });

    expect(report).toHaveBeenCalledTimes(1);
  });

  it('异常风暴下淘汰最久未出现的指纹', () => {
    const report = vi.fn();
    configureErrorReporter({ adapter: { report } });

    reportApplicationError(new Error('oldest-fingerprint'), {
      source: 'window',
    });
    for (let index = 0; index < 100; index += 1) {
      reportApplicationError(new Error(`error-storm-${index}`), {
        source: 'window',
      });
    }
    reportApplicationError(new Error('oldest-fingerprint'), {
      source: 'window',
    });

    expect(report).toHaveBeenCalledTimes(102);
  });
});
