/**
 * 只简化 morphicons 每帧补间输出的 M/L/Z 折线，静止态与贝塞尔曲线（C/Q 等）保持原样。
 *
 * 形变引擎把每一帧采样成密集短线段的折线，部分浏览器（典型是 WKWebView）会把这些密集短线
 * 描得比等价原路径更粗；在真正写入 <path d> 之前按 0.03 的容差抽稀可消除这种观感差异。
 * 0.03 是 24 单位网格上的距离，16px 图标的最大轮廓误差仅约 0.02px。
 */
export function simplifyMorphPath(d: string): string {
  if (!d.includes('L') || /[^MLZ0-9eE+.,\s-]/.test(d)) return d;

  return (d.match(/M[^M]*/g) ?? []).map(simplifySubpath).join('');
}

const toleranceSquared = 0.03 ** 2;
const numberPattern = /[-+]?(?:\d*\.?\d+)(?:[eE][-+]?\d+)?/g;

function simplifySubpath(d: string): string {
  const coordinates = (d.match(numberPattern) ?? []).map(Number);
  const count = coordinates.length / 2;
  if (
    count <= 2 ||
    !Number.isInteger(count) ||
    coordinates.some((value) => !Number.isFinite(value))
  ) {
    return d;
  }

  const keep = new Uint8Array(count);
  keep[0] = 1;
  keep[count - 1] = 1;
  // 使用显式栈，避免外部图标包含很长路径时递归溢出；各子路径独立，不合并轮廓或孔洞。
  const pending: [number, number][] = [[0, count - 1]];
  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const [first, last] = entry;
    const x = coordinates[first * 2] ?? 0;
    const y = coordinates[first * 2 + 1] ?? 0;
    const dx = (coordinates[last * 2] ?? 0) - x;
    const dy = (coordinates[last * 2 + 1] ?? 0) - y;
    const lengthSquared = dx * dx + dy * dy;
    let farthest = -1;
    let maxDistance = toleranceSquared;
    for (let i = first + 1; i < last; i++) {
      const px = (coordinates[i * 2] ?? 0) - x;
      const py = (coordinates[i * 2 + 1] ?? 0) - y;
      const t = lengthSquared
        ? Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared))
        : 0;
      const distance = (px - t * dx) ** 2 + (py - t * dy) ** 2;
      if (distance > maxDistance) {
        maxDistance = distance;
        farthest = i;
      }
    }
    if (farthest < 0) continue;
    keep[farthest] = 1;
    pending.push([first, farthest], [farthest, last]);
  }

  let result = `M${coordinates[0]} ${coordinates[1]}`;
  for (let i = 1; i < count; i++) {
    if (keep[i]) result += `L${coordinates[i * 2]} ${coordinates[i * 2 + 1]}`;
  }
  return result + (d.trimEnd().endsWith('Z') ? 'Z' : '');
}
