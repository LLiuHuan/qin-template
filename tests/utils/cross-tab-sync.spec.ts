import { reactive } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  disposeCrossTabTransport,
  initializeCrossTabTransport,
  publishPreferenceSyncEvent,
  publishSessionSyncEvent,
  shouldClearPersistedToken,
} from '@/utils/cross-tab-sync';
import { PreferenceDefaults } from '@/utils/preference';

/** BroadcastChannel 替身：记录发出的消息，并允许测试模拟其它标签页投递事件。 */
interface SyncEnvelope {
  id: string;
  payload?: unknown;
  sourceId: string;
  timestamp: number;
  type: string;
  version: number;
}

class FakeBroadcastChannel {
  static latest: FakeBroadcastChannel | undefined;

  readonly messages: SyncEnvelope[] = [];
  private readonly listeners: ((event: { data: unknown }) => void)[] = [];

  constructor() {
    FakeBroadcastChannel.latest = this;
  }

  addEventListener(
    _type: string,
    listener: (event: { data: unknown }) => void,
  ): void {
    this.listeners.push(listener);
  }

  close(): void {
    this.listeners.length = 0;
  }

  emit(data: unknown): void {
    for (const listener of this.listeners) listener({ data });
  }

  postMessage(message: SyncEnvelope): void {
    this.messages.push(message);
  }
}

function setupTransport(): {
  channel: FakeBroadcastChannel;
  handler: ReturnType<typeof vi.fn>;
} {
  FakeBroadcastChannel.latest = undefined;
  vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel);
  // node 环境的 globalThis 没有这些监听接口，需先补齐才能建立通信。
  vi.stubGlobal('addEventListener', vi.fn());
  vi.stubGlobal('removeEventListener', vi.fn());
  const handler = vi.fn();
  initializeCrossTabTransport(handler);
  const channel = FakeBroadcastChannel.latest;
  if (!channel) throw new Error('BroadcastChannel was not created');
  return { channel, handler };
}

describe('cross-tab preference snapshots', () => {
  it('serializes Vue reactive preferences into a cloneable plain snapshot', () => {
    const preferences = reactive(structuredClone(PreferenceDefaults));
    preferences.theme.primaryColor = '#ef4444';

    const event = publishPreferenceSyncEvent(preferences);

    expect(event.payload.preferences.theme.primaryColor).toBe('#ef4444');
    expect(event.payload.preferences).not.toBe(preferences);
  });
});

describe('cross-tab login token handling', () => {
  it('keeps the persisted token written by the new account', () => {
    // 发送方广播前已经写好新 token，接收方读到的就是同一个值：必须保留，
    // 否则「记住登录」刚写入的凭据会被删掉，刷新后掉登录。
    expect(
      shouldClearPersistedToken('new-token', {
        previousToken: 'old-token',
        token: 'new-token',
      }),
    ).toBe(false);
  });

  it('clears the persisted token left by the previous account', () => {
    expect(
      shouldClearPersistedToken('old-token', {
        previousToken: 'old-token',
        token: 'new-token',
      }),
    ).toBe(true);
  });

  it('keeps an empty persisted token when the sender did not persist one', () => {
    // 未勾选「记住登录」时双方都没有持久化 token，无需清理。
    expect(
      shouldClearPersistedToken(null, { previousToken: null, token: null }),
    ).toBe(false);
  });

  it('clears the persisted token when the sender only used sessionStorage', () => {
    // 发送方未勾选「记住登录」，共享存储里的旧账号 token 仍应被清理。
    expect(
      shouldClearPersistedToken('old-token', {
        previousToken: 'old-token',
        token: null,
      }),
    ).toBe(true);
  });

  it('clears a stale token when the sender had none before logging in', () => {
    expect(
      shouldClearPersistedToken('stale-token', {
        previousToken: null,
        token: 'new-token',
      }),
    ).toBe(true);
  });

  it('keeps the token written by a third tab that logged in concurrently', () => {
    // 本地值既不是发送方新 token、也不是它替换掉的旧 token，说明又一个标签页
    // 在这中间完成了登录，删除会误伤后来者的「记住登录」。
    expect(
      shouldClearPersistedToken('third-token', {
        previousToken: 'old-token',
        token: 'new-token',
      }),
    ).toBe(false);
  });
});

describe('cross-tab login event transport', () => {
  afterEach(() => {
    disposeCrossTabTransport();
    vi.unstubAllGlobals();
  });

  it('broadcasts the persisted token written by the sending tab', () => {
    const { channel } = setupTransport();

    publishSessionSyncEvent('login', {
      previousToken: 'token-old',
      token: 'token-a',
    });

    expect(channel.messages).toHaveLength(1);
    expect(channel.messages[0]).toMatchObject({
      payload: { previousToken: 'token-old', token: 'token-a' },
      type: 'login',
    });
  });

  it('accepts login events only when they carry the current protocol payload', () => {
    const { channel, handler } = setupTransport();
    publishSessionSyncEvent('login', {
      previousToken: null,
      token: 'token-a',
    });
    // 从自己发出的消息里取当前协议版本，避免版本升级后测试写死过期数字。
    const currentVersion = channel.messages[0]?.version ?? 0;
    const base = {
      sourceId: 'other-tab',
      timestamp: Date.now(),
      version: currentVersion,
    };

    channel.emit({
      ...base,
      id: 'foreign-current',
      payload: { previousToken: null, token: 'token-b' },
      type: 'login',
    });
    expect(handler).toHaveBeenCalledTimes(1);

    // 旧协议消息没有 payload：必须整条忽略，不能按旧逻辑误删共享 token。
    channel.emit({
      ...base,
      id: 'foreign-legacy',
      type: 'login',
      version: currentVersion - 1,
    });
    expect(handler).toHaveBeenCalledTimes(1);

    // 同版本但缺少 payload 的脏消息同样忽略。
    channel.emit({ ...base, id: 'foreign-broken', type: 'login' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('accepts logout and expired events from the previous protocol version', () => {
    const { channel, handler } = setupTransport();
    publishSessionSyncEvent('login', {
      previousToken: null,
      token: 'token-a',
    });
    const currentVersion = channel.messages[0]?.version ?? 0;
    const base = {
      sourceId: 'other-tab',
      timestamp: Date.now(),
      version: currentVersion - 1,
    };

    // 事件结构没变的退出类消息必须继续接受，否则部署/热更新混版窗口内旧标签页
    // 的登出与过期会被整体丢弃。
    channel.emit({ ...base, id: 'foreign-logout', type: 'logout' });
    channel.emit({ ...base, id: 'foreign-expired', type: 'expired' });
    expect(handler).toHaveBeenCalledTimes(2);
  });
});
