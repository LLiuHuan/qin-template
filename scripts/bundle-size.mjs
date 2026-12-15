import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const ASSET_DIRECTORY = new URL('../dist/assets/', import.meta.url);
const PACKAGE_JSON = new URL('../package.json', import.meta.url);

/**
 * 预算按产物使用的主 UI 库下发（ARCHITECTURE.md §10 决策 9）。
 *
 * 背景：平台外壳固定用 shadcn（`@/components/ui`，见 §2.2 的 Vben 模式），业务页面直接使用
 * 目标库。所以任何非 shadcn 产物天然同时装着两套库，体积基准不可能与默认产物相同。
 *
 * 生成的模板项目在 package.json 里只声明"页面用的库"，这里据此选预算：
 *   - 默认产物（没有业务库依赖）→ shadcn 基准
 *   - 生成的 <ui> 产物 → 页面用该库，外壳仍是 shadcn → 更大的预算
 * 每个非默认数字都按实测校准过（见 ARCHITECTURE.md §5 产物矩阵）。
 */
const BUDGETS = {
  // 数值按 2026-11-20 生成产物实测 + 约 15% 余量校准（见 ARCHITECTURE.md §5）。
  // cssAsset 单独给：element-plus 是整包引入样式（单个 css 约 466 KiB），
  // 其余库的样式是按需的，统一 160 KiB 的默认值不够用。
  antd: { cssAsset: 160 * 1024, jsAsset: 460 * 1024, total: 730 * 1024 },
  'antdv-next': {
    cssAsset: 160 * 1024,
    jsAsset: 500 * 1024,
    total: 800 * 1024,
  },
  element: { cssAsset: 560 * 1024, jsAsset: 480 * 1024, total: 640 * 1024 },
  naive: { cssAsset: 180 * 1024, jsAsset: 640 * 1024, total: 720 * 1024 },
  tdesign: { cssAsset: 180 * 1024, jsAsset: 420 * 1024, total: 670 * 1024 },
  // 512 KiB 在 a17b78f 之后就已经超了（实测 552.7 KiB），属于存量违约而非 M0 引入；
  // 1.0.4 实测 560.1 KiB，1.1.0 加入通用列表页（schema + 适配层 + 示例页）后 585.8 KiB，
  // 因此把迁移空间抬到 600 KiB（余量约 14 KiB）。512 KiB 仍是收敛目标，不是新的目标线。
  shadcn: { cssAsset: 160 * 1024, jsAsset: 360 * 1024, total: 600 * 1024 },
};

/** 按 package.json 的依赖判断产物用的是哪个 UI 库。 */
async function detectUiLibrary() {
  const manifest = JSON.parse(await readFile(PACKAGE_JSON, 'utf8'));
  const dependencies = {
    ...manifest.dependencies,
    ...manifest.devDependencies,
  };
  if (dependencies['ant-design-vue']) return 'antd';
  if (dependencies['antdv-next']) return 'antdv-next';
  if (dependencies['element-plus']) return 'element';
  if (dependencies['naive-ui']) return 'naive';
  if (dependencies['tdesign-vue-next']) return 'tdesign';
  return 'shadcn';
}

const uiLibrary = await detectUiLibrary();
const budget = BUDGETS[uiLibrary];
if (!budget) {
  throw new Error(
    `未知的 UI 库 "${uiLibrary}"：请在 scripts/bundle-size.mjs 的 BUDGETS 里登记预算。`,
  );
}
const MAX_JS_ASSET_BYTES = budget.jsAsset;
const MAX_TOTAL_GZIP_BYTES = budget.total;
const MAX_CSS_ASSET_BYTES = budget.cssAsset;

function formatSize(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

const fileNames = (await readdir(ASSET_DIRECTORY)).filter((fileName) =>
  /\.(?:css|js)$/u.test(fileName),
);
const assets = await Promise.all(
  fileNames.map(async (fileName) => {
    const content = await readFile(new URL(fileName, ASSET_DIRECTORY));
    return {
      fileName,
      gzipBytes: gzipSync(content).byteLength,
      rawBytes: content.byteLength,
    };
  }),
);
assets.sort((left, right) => right.rawBytes - left.rawBytes);

console.log(
  assets
    .slice(0, 15)
    .map(
      ({ fileName, gzipBytes, rawBytes }) =>
        `${fileName.padEnd(42)} raw ${formatSize(rawBytes).padStart(10)} gzip ${formatSize(gzipBytes).padStart(10)}`,
    )
    .join('\n'),
);

const totalGzipBytes = assets.reduce(
  (total, asset) => total + asset.gzipBytes,
  0,
);
console.log(
  `UI library: ${uiLibrary}（预算：单 CSS ${formatSize(MAX_CSS_ASSET_BYTES)}，单 JS ${formatSize(MAX_JS_ASSET_BYTES)}，总计 ${formatSize(MAX_TOTAL_GZIP_BYTES)}）`,
);
console.log(`Total JS/CSS gzip size: ${formatSize(totalGzipBytes)}`);

if (process.argv.includes('--check')) {
  const violations = assets.flatMap(({ fileName, rawBytes }) => {
    const limit = fileName.endsWith('.css')
      ? MAX_CSS_ASSET_BYTES
      : MAX_JS_ASSET_BYTES;
    return rawBytes > limit
      ? [`${fileName}: ${formatSize(rawBytes)} > ${formatSize(limit)}`]
      : [];
  });
  if (totalGzipBytes > MAX_TOTAL_GZIP_BYTES) {
    violations.push(
      `total gzip: ${formatSize(totalGzipBytes)} > ${formatSize(MAX_TOTAL_GZIP_BYTES)}`,
    );
  }
  if (violations.length) {
    throw new Error(`Bundle size budget exceeded:\n${violations.join('\n')}`);
  }
}
