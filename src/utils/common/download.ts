/** 文件名中会破坏路径解析或 `download` 属性的字符，统一替换为下划线。 */
const INVALID_FILENAME_CHARS = /[/\\:*?"<>|]/g;

/** 控制字符（含换行、制表符）会导致下载失败或文件名错乱，直接去掉。 */
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

/** 清洗后为空（或只有空白）时使用的兜底文件名。 */
const DEFAULT_FILENAME = 'download';

/**
 * 把后端返回的展示名安全化为可直接用于下载的文件名。
 *
 * 只做下载所需的清理，不改动中文与空格：去掉路径分隔符、Windows 保留字符
 * 与控制字符，清洗后为空则回落到 `download`，避免浏览器把文件丢进错误目录
 * 或直接把下载标记为失败。
 */
function sanitizeFilename(filename: string): string {
  const sanitized = filename
    .replace(INVALID_FILENAME_CHARS, '_')
    .replace(CONTROL_CHARS, '')
    .trim();
  return sanitized || DEFAULT_FILENAME;
}

/**
 * 触发浏览器下载一段 Blob 数据。
 *
 * 统一在此处创建/释放 object URL：调用方只关心数据与文件名，
 * 避免各页面重复实现且各自同步 `revokeObjectURL`。
 */
function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeFilename(filename);
  link.style.display = 'none';
  document.body.append(link);

  try {
    link.click();
  } finally {
    link.remove();
    // 同步 revoke 会在下载真正开始前就释放 blob 源，Safari/Firefox 上可能
    // 直接得到失败或空文件；推迟到下一个宏任务，等 click 触发的下载导航
    // 已经拿到 url 后再释放，同时仍保证 object URL 不被长期占用。
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export { sanitizeFilename, saveBlob };
