import { describe, expect, it } from 'vitest';

import {
  createRequestKey,
  executionStatusMeta,
  formatDuration,
  formatUnixSeconds,
  policyLabelKey,
  runStatusMeta,
  syncStatusMeta,
} from '@/views/system/cron/utils';

describe('cron policy labels', () => {
  it('maps every declared policy to its own key', () => {
    expect(policyLabelKey(1)).toBe('systemCron.policySame');
    expect(policyLabelKey(2)).toBe('systemCron.policySingle');
    expect(policyLabelKey(3)).toBe('systemCron.policyOnce');
    expect(policyLabelKey(4)).toBe('systemCron.policyTimes');
  });

  it('falls back for unknown policies instead of guessing', () => {
    expect(policyLabelKey(0)).toBe('systemCron.policyUnknown');
    expect(policyLabelKey(99)).toBe('systemCron.policyUnknown');
  });
});

describe('cron execution status', () => {
  it('keeps failure-like states visually distinct', () => {
    expect(executionStatusMeta(1)).toEqual({
      key: 'systemCron.statusPending',
      tone: 'info',
    });
    expect(executionStatusMeta(3)).toEqual({
      key: 'systemCron.statusSucceeded',
      tone: 'success',
    });
    expect(executionStatusMeta(4).tone).toBe('danger');
    expect(executionStatusMeta(5).tone).toBe('danger');
    expect(executionStatusMeta(6).tone).toBe('muted');
  });

  it('treats missing results as unknown rather than success', () => {
    expect(executionStatusMeta(7)).toEqual({
      key: 'systemCron.statusUnknown',
      tone: 'warning',
    });
    expect(executionStatusMeta(0).key).toBe('systemCron.statusUnknown');
    expect(executionStatusMeta(42).key).toBe('systemCron.statusUnknown');
  });
});

describe('cron run status', () => {
  it('distinguishes processing, success, failure, and unknown', () => {
    expect(runStatusMeta(1).key).toBe('systemCron.statusProcessing');
    expect(runStatusMeta(2).key).toBe('systemCron.statusSucceeded');
    expect(runStatusMeta(3)).toEqual({
      key: 'systemCron.statusFailed',
      tone: 'danger',
    });
    expect(runStatusMeta(4).key).toBe('systemCron.statusUnknown');
  });
});

describe('cron runtime sync status', () => {
  it('maps applied and failed states to opposite tones', () => {
    expect(syncStatusMeta(1).key).toBe('systemCron.syncPending');
    expect(syncStatusMeta(2).key).toBe('systemCron.syncProcessing');
    expect(syncStatusMeta(3)).toEqual({
      key: 'systemCron.syncApplied',
      tone: 'success',
    });
    expect(syncStatusMeta(4)).toEqual({
      key: 'systemCron.syncFailed',
      tone: 'danger',
    });
    expect(syncStatusMeta(5).key).toBe('systemCron.syncSuperseded');
  });
});

describe('cron time and duration formatting', () => {
  it('renders missing timestamps as an em dash', () => {
    expect(formatUnixSeconds(0)).toBe('—');
    expect(formatUnixSeconds(undefined)).toBe('—');
    expect(formatDuration(0)).toBe('—');
    expect(formatDuration(-1)).toBe('—');
  });

  it('switches from milliseconds to seconds at one second', () => {
    expect(formatDuration(999)).toBe('999 ms');
    expect(formatDuration(1500)).toBe('1.50 s');
  });

  it('formats Unix seconds in local time', () => {
    // 2026-09-17T19:10:24+08:00
    expect(formatUnixSeconds(1789739424)).toMatch(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/u,
    );
  });
});

describe('manual execution request key', () => {
  it('satisfies the backend 8-64 character ASCII contract', () => {
    const key = createRequestKey();
    expect(key).toMatch(/^manual-\d+-[a-z0-9]+$/u);
    expect(key.length).toBeGreaterThanOrEqual(8);
    expect(key.length).toBeLessThanOrEqual(64);
  });

  it('does not repeat itself', () => {
    expect(createRequestKey()).not.toBe(createRequestKey());
  });
});
