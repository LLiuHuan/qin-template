const MAX_TIMER_DELAY_MS = 2_147_483_647;

/** 将分钟配置转换成浏览器可安全调度的毫秒数，无效值表示禁用轮询。 */
function normalizePollingInterval(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return Math.min(value * 60_000, MAX_TIMER_DELAY_MS);
}

export { MAX_TIMER_DELAY_MS, normalizePollingInterval };
