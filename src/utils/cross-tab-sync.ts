import type { PreferenceType } from '@/utils/preference';
import { storagePrefix } from '@/utils/storage';

const CHANNEL_NAME = `${storagePrefix}cross-tab-sync`;
const STORAGE_EVENT_KEY = `${storagePrefix}cross-tab-sync-event`;
// 协议版本随事件结构变化递增：v2 的 login 事件新增了必填 payload（token 与
// previousToken），旧版本页面无法识别，会把它当成「不带 token 的登录消息」并误删
// 共享凭据，因此 login 只接受当前版本。logout/expired 的事件结构在 v2 没有变化，
// 继续接受 v1 消息，否则部署/HMR 混版窗口内旧标签页的退出事件会被整体丢弃。
const PROTOCOL_VERSION = 2;
const MIN_SUPPORTED_PROTOCOL_VERSION = 1;
const MAX_EVENT_AGE = 60_000;
const MAX_SEEN_EVENTS = 100;

export type SessionSyncEventType = 'expired' | 'login' | 'logout';

/**
 * 登录事件携带发送方写入 localStorage 的持久化 token（未勾选「记住登录」时为 null）。
 *
 * 同源标签页共享同一份 localStorage，token 在广播之前就已经保存在双方都能读到的
 * 存储里，因此把它放进 BroadcastChannel 消息不会额外扩大凭据暴露面；接收方需要
 * 这个值来区分「新账号刚写入的 token」和「旧账号残留的 token」。
 */
export interface SessionLoginPayload {
  /** 发送方登录后写入 localStorage 的持久化 token（未勾选「记住登录」时为 null）。 */
  token: string | null;
  /**
   * 发送方登录前共享存储里的旧 token。
   *
   * 接收方只在「本地值仍是这个旧 token」时才删除；若本地值已被另一个标签页
   * 换成新 token（两个标签同时登录不同账号），删除会误伤后写入的凭据。
   */
  previousToken: string | null;
}

interface EventBase {
  id: string;
  sourceId: string;
  timestamp: number;
  version: typeof PROTOCOL_VERSION;
}

export type CrossTabSyncEvent =
  | (EventBase & {
      payload: { preferences: PreferenceType };
      type: 'preferences';
    })
  | (EventBase & {
      payload: SessionLoginPayload;
      type: 'login';
    })
  | (EventBase & {
      payload?: never;
      type: Exclude<SessionSyncEventType, 'login'>;
    });

type CrossTabEventHandler = (event: CrossTabSyncEvent) => void;

let sourceId: string | undefined;
let sequence = 0;
let channel: BroadcastChannel | undefined;
let storageListener: ((event: StorageEvent) => void) | undefined;
let pageHideListener: ((event: PageTransitionEvent) => void) | undefined;
let eventHandler: CrossTabEventHandler | undefined;
const seenEventIds = new Set<string>();

function createSourceId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSyncEvent(value: unknown): value is CrossTabSyncEvent {
  if (!isRecord(value)) return false;
  if (
    typeof value.version !== 'number' ||
    value.version < MIN_SUPPORTED_PROTOCOL_VERSION ||
    value.version > PROTOCOL_VERSION ||
    typeof value.id !== 'string' ||
    typeof value.sourceId !== 'string' ||
    typeof value.timestamp !== 'number' ||
    Date.now() - value.timestamp > MAX_EVENT_AGE ||
    value.timestamp - Date.now() > MAX_EVENT_AGE
  ) {
    return false;
  }

  if (value.type === 'preferences') {
    return isRecord(value.payload) && isRecord(value.payload.preferences);
  }
  if (value.type === 'login') {
    // login 会改动共享凭据，只接受当前版本，避免旧页面按旧语义误删 token。
    return (
      value.version === PROTOCOL_VERSION &&
      isRecord(value.payload) &&
      (value.payload.token === null ||
        typeof value.payload.token === 'string') &&
      (value.payload.previousToken === null ||
        typeof value.payload.previousToken === 'string')
    );
  }
  return value.type === 'expired' || value.type === 'logout';
}

function rememberEvent(id: string): void {
  seenEventIds.add(id);
  if (seenEventIds.size <= MAX_SEEN_EVENTS) return;
  const oldestId = seenEventIds.values().next().value;
  if (typeof oldestId === 'string') seenEventIds.delete(oldestId);
}

function receiveEvent(value: unknown): void {
  if (!isSyncEvent(value) || value.sourceId === sourceId) return;
  if (seenEventIds.has(value.id)) return;
  rememberEvent(value.id);
  eventHandler?.(value);
}

function writeStorageFallback(event: CrossTabSyncEvent): void {
  try {
    // 每条消息都有唯一 id，即使内容相同也会触发其他页面的 storage 事件。
    localStorage.setItem(STORAGE_EVENT_KEY, JSON.stringify(event));
    localStorage.removeItem(STORAGE_EVENT_KEY);
  } catch {
    // 禁用 Web Storage 时 BroadcastChannel 仍可继续工作。
  }
}

function publishEvent(
  event:
    | { payload: { preferences: PreferenceType }; type: 'preferences' }
    | { payload: SessionLoginPayload; type: 'login' }
    | { type: Exclude<SessionSyncEventType, 'login'> },
): CrossTabSyncEvent {
  sourceId ??= createSourceId();
  const envelope = {
    ...event,
    id: `${sourceId}:${Date.now()}:${++sequence}`,
    sourceId,
    timestamp: Date.now(),
    version: PROTOCOL_VERSION,
  } as CrossTabSyncEvent;
  rememberEvent(envelope.id);

  try {
    const activeChannel = channel;
    if (activeChannel) {
      // channel 的类型就是 BroadcastChannel，不是 Window；unicorn 那条按 Window
      // 规则要求 targetOrigin，对广播频道并不适用。
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      activeChannel.postMessage(envelope);
    }
  } catch {
    // 消息不可克隆或频道被浏览器关闭时仍尝试 storage 兼容通道。
  }
  writeStorageFallback(envelope);
  return envelope;
}

/**
 * 广播会话状态变化。
 *
 * login 事件必须携带发送方刚写入的持久化 token，接收方据此判断是否需要清理
 * 共享存储里的旧凭据；其余事件不传递 token 或用户资料。
 */
export function publishSessionSyncEvent(
  type: 'login',
  payload: SessionLoginPayload,
): void;
export function publishSessionSyncEvent(
  type: Exclude<SessionSyncEventType, 'login'>,
): void;
export function publishSessionSyncEvent(
  type: SessionSyncEventType,
  payload?: SessionLoginPayload,
): void {
  if (type === 'login') {
    // 兼容未传 payload 的旧调用方：缺省按「前后都没有持久化 token」处理。
    publishEvent({
      payload: payload ?? { token: null, previousToken: null },
      type,
    });
    return;
  }
  publishEvent({ type });
}

/**
 * 判断接收方是否需要删除共享存储里的持久化 token。
 *
 * 发送方在广播登录事件之前已经写好新 token，而同源标签页共享同一份 localStorage，
 * 因此接收方读到的通常就是事件里的新 token；两者相等说明这是新账号刚写入的凭据，
 * 必须保留（否则「记住登录」会失效）。只有不一致时才说明是旧账号残留，可以清理。
 */
export function shouldClearPersistedToken(
  storedToken: string | null,
  payload: SessionLoginPayload,
): boolean {
  if (storedToken === null) return false;
  // 与发送方新 token 相同：新账号刚写入的凭据，保留。
  if (storedToken === payload.token) return false;
  // 发送方登录前没有持久化 token，说明本地值来自更早的会话，属于残留。
  if (payload.previousToken === null) return true;
  // 只有本地值仍是发送方替换掉的那个旧 token 时才清理；若已被其它标签页
  // 换成第三个 token，贸然删除会误伤后来者的「记住登录」。
  return storedToken === payload.previousToken;
}

/** 广播完整偏好快照，确保主题、布局和语言在所有页面保持一致。 */
export function publishPreferenceSyncEvent(
  preferences: PreferenceType,
): CrossTabSyncEvent & { type: 'preferences' } {
  return publishEvent({
    // Pinia/Vue 的响应式 Proxy 不能直接 structuredClone；偏好模型只包含可持久化
    // 基础值，先序列化为纯对象也与 Pinia 持久化的数据边界保持一致。
    payload: {
      preferences: JSON.parse(JSON.stringify(preferences)) as PreferenceType,
    },
    type: 'preferences',
  }) as CrossTabSyncEvent & { type: 'preferences' };
}

/**
 * 建立同源页面通信。BroadcastChannel 是主通道，storage 事件用于不支持它的
 * 浏览器；事件 id 会去重两个通道收到的同一条消息。
 */
export function initializeCrossTabTransport(
  handler: CrossTabEventHandler,
): () => void {
  disposeCrossTabTransport();
  sourceId ??= createSourceId();
  eventHandler = handler;

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.addEventListener('message', (event: MessageEvent<unknown>) => {
        receiveEvent(event.data);
      });
    } catch {
      channel = undefined;
    }
  }

  storageListener = (event) => {
    if (event.key !== STORAGE_EVENT_KEY || !event.newValue) return;
    try {
      receiveEvent(JSON.parse(event.newValue) as unknown);
    } catch {
      // 忽略来自损坏缓存或其它脚本的非法消息。
    }
  };
  globalThis.addEventListener('storage', storageListener);

  pageHideListener = (event) => {
    // 进入往返缓存的页面仍可能恢复使用；仅在真正卸载时关闭通信资源。
    if (!event.persisted) disposeCrossTabTransport();
  };
  globalThis.addEventListener('pagehide', pageHideListener);
  return disposeCrossTabTransport;
}

/** 关闭通信通道并移除监听器，避免页面卸载或 HMR 后残留重复订阅。 */
export function disposeCrossTabTransport(): void {
  channel?.close();
  channel = undefined;
  if (storageListener) {
    globalThis.removeEventListener('storage', storageListener);
    storageListener = undefined;
  }
  if (pageHideListener) {
    globalThis.removeEventListener('pagehide', pageHideListener);
    pageHideListener = undefined;
  }
  eventHandler = undefined;
}
