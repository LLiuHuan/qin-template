import { describe, expect, it } from 'vitest';

import { resolveLockRestoreState } from '@/components/core/layouts/components/lock-screen-state';

function lockMarker(value: unknown): string {
  return JSON.stringify(value);
}

describe('resolveLockRestoreState', () => {
  it('没有锁定标记时视为未锁定', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: 'user-1',
        hasSecret: false,
        legacyMarker: null,
        marker: null,
      }),
    ).toBe('unlocked');
  });

  it('标记损坏时视为未锁定，避免刷新后卡在异常状态', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: 'user-1',
        hasSecret: true,
        legacyMarker: null,
        marker: '{invalid-json',
      }),
    ).toBe('unlocked');
  });

  it('标记未处于锁定状态时视为未锁定', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: 'user-1',
        hasSecret: true,
        legacyMarker: null,
        marker: lockMarker({ locked: false, userId: 'user-1' }),
      }),
    ).toBe('unlocked');
  });

  it('账号匹配且摘要存在时恢复锁定', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: 'user-1',
        hasSecret: true,
        legacyMarker: null,
        marker: lockMarker({ locked: true, userId: 'user-1' }),
      }),
    ).toBe('locked');
  });

  it('用户资料尚未恢复时仍按标记恢复锁定', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: undefined,
        hasSecret: true,
        legacyMarker: null,
        marker: lockMarker({ locked: true, userId: 'user-1' }),
      }),
    ).toBe('locked');
  });

  it('账号匹配但摘要丢失时强制退出登录，防止清存储绕过锁屏', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: 'user-1',
        hasSecret: false,
        legacyMarker: null,
        marker: lockMarker({ locked: true, userId: 'user-1' }),
      }),
    ).toBe('logout');
  });

  it('当前用户资料尚未恢复且摘要丢失时不做登出，归属未知不能误清会话', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: undefined,
        hasSecret: false,
        legacyMarker: null,
        marker: lockMarker({ locked: true, userId: 'user-1' }),
      }),
    ).toBe('unlocked');
  });

  it('标记属于其他账号时不锁定，并交由调用方清理该标记', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: 'user-2',
        hasSecret: true,
        legacyMarker: null,
        marker: lockMarker({ locked: true, userId: 'user-1' }),
      }),
    ).toBe('unlocked');
  });

  it('旧版无 userId 的标记清掉并视为未锁定，升级用户不会被登出', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: 'user-1',
        hasSecret: false,
        legacyMarker: lockMarker({ locked: true }),
        marker: null,
      }),
    ).toBe('unlocked');
  });

  it('旧版标记带 userId 但没有对应摘要时视为未锁定，不强制登出', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: 'user-1',
        hasSecret: false,
        legacyMarker: lockMarker({ locked: true, userId: 'user-1' }),
        marker: null,
      }),
    ).toBe('unlocked');
  });

  it('当前 key 没有标记时回退读取旧版 key', () => {
    expect(
      resolveLockRestoreState({
        currentUserId: 'user-1',
        hasSecret: true,
        legacyMarker: lockMarker({ locked: true, userId: 'user-1' }),
        marker: null,
      }),
    ).toBe('locked');
  });
});
