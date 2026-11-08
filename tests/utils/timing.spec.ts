import { describe, expect, it } from 'vitest';

import { MAX_TIMER_DELAY_MS, normalizePollingInterval } from '@/utils/common';

describe('normalizePollingInterval', () => {
  it('把正数分钟转换成毫秒', () => {
    expect(normalizePollingInterval(5)).toBe(300_000);
    expect(normalizePollingInterval(0.5)).toBe(30_000);
  });

  it('拒绝无法安全调度的禁用值', () => {
    expect(normalizePollingInterval(0)).toBeUndefined();
    expect(normalizePollingInterval(-1)).toBeUndefined();
    expect(normalizePollingInterval(Number.NaN)).toBeUndefined();
    expect(normalizePollingInterval(Number.POSITIVE_INFINITY)).toBeUndefined();
    expect(normalizePollingInterval('5')).toBeUndefined();
  });

  it('把超长间隔限制在浏览器定时器上限内', () => {
    expect(normalizePollingInterval(100_000)).toBe(MAX_TIMER_DELAY_MS);
  });
});
