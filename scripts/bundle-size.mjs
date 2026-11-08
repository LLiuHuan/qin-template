import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const ASSET_DIRECTORY = new URL('../dist/assets/', import.meta.url);
const MAX_CSS_ASSET_BYTES = 160 * 1024;
const MAX_JS_ASSET_BYTES = 360 * 1024;
const MAX_TOTAL_GZIP_BYTES = 512 * 1024;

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
