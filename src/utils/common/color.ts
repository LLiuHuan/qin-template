/**
 * 颜色对比度工具。
 *
 * 主色由用户自定义，`--primary-foreground` 必须随主色一起切换：如果始终用白字，
 * 极浅色主色（如淡黄、淡粉）上的白色前景几乎看不见。这里只实现 WCAG 2.x 的
 * 相对亮度与对比度公式，保持纯函数，便于 Store 与单元测试复用。
 */

/** 支持 3/4/6/8 位十六进制颜色，与偏好校验的格式保持一致。 */
const HEX_COLOR_PATTERN =
  /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/iu;

/** 浅色主色上使用的深色前景；不用纯黑，避免与浅色底形成生硬边界。 */
const DARK_FOREGROUND = '#111111';

/** 深色主色上使用的白色前景，也是非法颜色的回退值。 */
const LIGHT_FOREGROUND = '#ffffff';

/**
 * 白色前景可接受的最低对比度。
 *
 * 只按「白 / 深灰谁对比度更高」来选，白字对比度一旦低于约 4.7:1 就会翻成深灰，
 * 于是橙黄（#f59e0b，2.15:1）、柠檬绿（#10b981，2.54:1）、远峰蓝（#0ea5e9，2.78:1）
 * 这类中等亮度的品牌色上会顶着近黑图标，观感突兀。实测这类实心主色面用白字是
 * 常规做法，故把白字底线放到 2:1：白字还能达到 2:1 就优先白（图标/按钮文字）；
 * 只有淡黄、淡粉这类极浅色（白字 < 2:1，几乎看不清）才退回深灰前景。
 */
const WHITE_FOREGROUND_MIN_CONTRAST = 2;

type RgbChannels = [red: number, green: number, blue: number];

/** 解析十六进制颜色；非法值返回 undefined，由调用方决定回退策略。 */
function parseHexColor(color: string): RgbChannels | undefined {
  if (!HEX_COLOR_PATTERN.test(color)) return undefined;

  let hex = color.slice(1).toLowerCase();
  // 3/4 位简写先展开为 6/8 位；8 位颜色的 alpha 通道不参与亮度计算。
  if (hex.length === 3 || hex.length === 4) {
    // 十六进制串只含 ASCII 字符，按字符逐个翻倍即可；不用展开运算符以免被
    // `no-misused-spread` 误判为按 Unicode 码点拆分。
    hex = hex
      .split('')
      .map((channel) => channel + channel)
      .join('');
  }

  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

/** sRGB 通道归一化后的线性值，WCAG 相对亮度的计算步骤之一。 */
function linearizeChannel(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

/** 计算颜色的 WCAG 相对亮度（0–1）；非法颜色返回 undefined。 */
function getRelativeLuminance(color: string): number | undefined {
  const channels = parseHexColor(color);
  if (!channels) return undefined;

  const [red, green, blue] = channels;
  return (
    0.2126 * linearizeChannel(red) +
    0.7152 * linearizeChannel(green) +
    0.0722 * linearizeChannel(blue)
  );
}

/** 计算两个颜色的 WCAG 对比度（1–21）；任一颜色非法时返回 0。 */
function getContrastRatio(
  backgroundColor: string,
  foregroundColor: string,
): number {
  const background = getRelativeLuminance(backgroundColor);
  const foreground = getRelativeLuminance(foregroundColor);
  if (background === undefined || foreground === undefined) return 0;

  const lighter = Math.max(background, foreground);
  const darker = Math.min(background, foreground);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * 为主色挑选前景色：能看清就优先白，极浅色才退回深灰。
 *
 * 白色 / 深灰的对比度都按 WCAG 相对亮度计算；白字对比度达到 2:1 时直接用白
 * （保持品牌色按钮的常规观感），不足 2:1 才在白色与深灰里选对比度更高的那个，
 * 因此淡黄、淡粉等极浅色会落到深灰。非法颜色回退为白色，保持与
 * 现有 `--primary-foreground` 默认值一致。
 */
function pickContrastForeground(color: string): '#ffffff' | '#111111' {
  const lightContrast = getContrastRatio(color, LIGHT_FOREGROUND);
  if (lightContrast >= WHITE_FOREGROUND_MIN_CONTRAST) return LIGHT_FOREGROUND;

  const darkContrast = getContrastRatio(color, DARK_FOREGROUND);
  return darkContrast > lightContrast ? DARK_FOREGROUND : LIGHT_FOREGROUND;
}

/** 把 RGB 通道转回 `#rrggbb`，用于派生色输出。 */
function formatHexColor(channels: RgbChannels): string {
  return `#${channels
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`;
}

/** 按比例把颜色向目标色混合（0 = 原色，1 = 目标色）。 */
function mixHexColor(color: string, target: string, amount: number): string {
  const source = parseHexColor(color);
  const destination = parseHexColor(target);
  if (!source || !destination) return color;
  return formatHexColor(
    source.map((channel, index) =>
      Math.round(channel + (destination[index] - channel) * amount),
    ) as RgbChannels,
  );
}

/**
 * 让颜色对指定背景达到最小对比度（默认 3:1，WCAG 非文本对比度 AA 要求）。
 *
 * 聚焦环、边框这类非文本颜色直接复用品牌色时，浅色品牌色（如 `#f59e0b`）
 * 对白底不足 3:1，键盘焦点几乎看不见。这里按 10% 步进把颜色向「与背景相反的
 * 极端色」混合，直到达到目标对比度；无法达标时返回极端色兜底。
 */
function resolveAccessibleColor(
  color: string,
  background: string,
  minRatio = 3,
): string {
  const backgroundLuminance = getRelativeLuminance(background);
  const colorLuminance = getRelativeLuminance(color);
  if (backgroundLuminance === undefined || colorLuminance === undefined) {
    return color;
  }
  if (getContrastRatio(background, color) >= minRatio) return color;

  const target = backgroundLuminance > 0.5 ? '#000000' : '#ffffff';
  for (let step = 1; step <= 10; step += 1) {
    const mixed = mixHexColor(color, target, step / 10);
    if (getContrastRatio(background, mixed) >= minRatio) return mixed;
  }
  return target;
}

export {
  getContrastRatio,
  getRelativeLuminance,
  mixHexColor,
  pickContrastForeground,
  resolveAccessibleColor,
};
