import type { PreferenceType } from '@/utils/preference';
import { storagePrefix } from '@/utils/storage';

const CHANNEL_NAME = `${storagePrefix}cross-tab-sync`;
const STORAGE_EVENT_KEY = `${storagePrefix}cross-tab-sync-event`;
const PROTOCOL_VERSION = 1;
const MAX_EVENT_AGE = 60_000;
const MAX_SEEN_EVENTS = 100;

export type SessionSyncEventType = 'expired' | 'login' | 'logout';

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
      payload?: never;
      type: SessionSyncEventType;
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
    value.version !== PROTOCOL_VERSION ||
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
  return (
    value.type === 'expired' ||
    value.type === 'login' ||
    value.type === 'logout'
  );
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
    | { type: SessionSyncEventType },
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

/** 广播会话状态变化；消息只包含事件类型，不传递 token 或用户资料。 */
export function publishSessionSyncEvent(type: SessionSyncEventType): void {
  publishEvent({ type });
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
