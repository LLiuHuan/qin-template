/**
 * 锁屏刷新恢复的判定逻辑。
 *
 * 独立成纯函数便于单测：锁屏组件依赖 DOM/Web Storage，在 node 测试环境里无法
 * 直接挂载，而「刷新后该锁定、该解锁还是该登出」正是这段最容易出错的规则。
 */

/** 刷新后应恢复的锁屏状态：需要锁定、视为未锁定、直接退出登录。 */
export type LockRestoreState = 'locked' | 'unlocked' | 'logout';

export interface LockRestoreInput {
  /** 当前存储前缀下的锁定标记原始值。 */
  marker: string | null;
  /** 旧版固定前缀下的锁定标记原始值（升级兼容）。 */
  legacyMarker: string | null;
  /** 是否还存在可用的锁屏密码摘要；缺失说明凭据被清理过。 */
  hasSecret: boolean;
  /** 当前登录用户 ID；用户资料尚未恢复时为 undefined。 */
  currentUserId: string | undefined;
}

interface LockMarker {
  locked: boolean;
  userId: string | undefined;
}

/** 解析标记；损坏的 JSON 或非对象一律视为没有标记。 */
function parseMarker(raw: string | null): LockMarker | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return undefined;
    const record = parsed as Record<string, unknown>;
    const userId =
      typeof record.userId === 'string' && record.userId.trim()
        ? record.userId.trim()
        : undefined;
    return { locked: Boolean(record.locked), userId };
  } catch {
    return undefined;
  }
}

/**
 * 解析刷新后应恢复的锁屏状态。
 *
 * - 没有标记、标记损坏或未处于锁定状态：视为未锁定；
 * - 旧版 key 的标记只做「尽力恢复」：有摘要时继续锁定，没有摘要时视为未锁定。
 *   旧格式（`8dbc5e8`/`a31133b`）把摘要写在 marker 里、或在迁移期只有
 *   `{ locked, userId }`，新版本按新 key 找不到摘要属于正常升级形态，
 *   不能据此登出，否则正在锁屏的用户升级后会被静默踢到登录页；
 * - 当前 key 的标记没有 userId：无法绑定账号，清掉但不登出；
 * - 标记明确属于其他账号：当前会话不适用，视为未锁定；
 * - 当前用户尚未恢复（`currentUserId === undefined`）：无法判定归属，
 *   有摘要就恢复锁定，没有摘要也不能登出（归属未知时不冒险清理会话）；
 * - 标记属于当前账号但摘要缺失：说明锁屏凭据被清理过，必须退出登录，
 *   否则删除存储里的摘要就能绕过锁屏；
 * - 其余情况恢复锁定，要求输入原有密码。
 */
export function resolveLockRestoreState(
  input: LockRestoreInput,
): LockRestoreState {
  const marker = parseMarker(input.marker);
  if (!marker) {
    // 仅存在旧版 key 的标记：升级兼容路径，缺少配套的旧摘要属于预期情况。
    const legacy = parseMarker(input.legacyMarker);
    if (!legacy || !legacy.locked) return 'unlocked';
    return input.hasSecret ? 'locked' : 'unlocked';
  }
  if (!marker.locked) return 'unlocked';
  // 兼容旧版：没有 userId 的标记无法绑定账号，不据此登出。
  if (!marker.userId) return 'unlocked';
  if (input.currentUserId && marker.userId !== input.currentUserId) {
    return 'unlocked';
  }
  if (!input.hasSecret) {
    // 账号归属未知时不登出：宁可先解锁让用户重新操作，也不能误清别人的会话。
    return input.currentUserId ? 'logout' : 'unlocked';
  }
  return 'locked';
}
