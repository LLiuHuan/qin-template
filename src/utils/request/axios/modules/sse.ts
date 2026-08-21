import type { Method } from 'axios';
import type { RequestClient } from '../request-client';
import type { SseMessage, SseRequestOptions } from '../types';

function joinUrl(baseUrl: string | undefined, url: string): string {
  if (!baseUrl || /^https?:\/\//iu.test(url)) return url;
  if (/^https?:\/\//iu.test(baseUrl)) return new URL(url, baseUrl).toString();
  const normalizedBase = baseUrl.replace(/\/+$/u, '');
  const normalizedUrl = url.replace(/^\/+/, '');
  return `${normalizedBase}/${normalizedUrl}`;
}

function appendQuery(url: string, data: unknown): string {
  if (data === undefined || data === null) return url;

  const params = new URLSearchParams();
  if (data instanceof URLSearchParams) {
    data.forEach((value, key) => params.append(key, value));
  } else if (typeof data === 'object' && !Array.isArray(data)) {
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        value.forEach((item) => params.append(key, String(item)));
      } else {
        params.append(key, String(value));
      }
    }
  } else {
    return url;
  }

  const query = params.toString();
  if (!query) return url;
  return `${url}${url.includes('?') ? '&' : '?'}${query}`;
}

function parseEvent(block: string): SseMessage | undefined {
  const event: SseMessage = { data: '' };
  const data: string[] = [];
  for (const line of block.split(/\r?\n/u)) {
    if (!line || line.startsWith(':')) continue;
    const separator = line.indexOf(':');
    const field = separator < 0 ? line : line.slice(0, separator);
    const value =
      separator < 0 ? '' : line.slice(separator + 1).replace(/^ /u, '');
    if (field === 'data') data.push(value);
    else if (field === 'event') event.event = value;
    else if (field === 'id') event.id = value;
    else if (field === 'retry' && /^\d+$/u.test(value))
      event.retry = Number(value);
  }
  event.data = data.join('\n');
  return data.length > 0 || event.event || event.id ? event : undefined;
}

class SSE {
  constructor(private readonly client: RequestClient) {}

  public postSSE(url: string, data?: unknown, options?: SseRequestOptions) {
    return this.requestSSE(url, data, { ...options, method: 'POST' });
  }

  public async requestSSE(
    url: string,
    data?: unknown,
    options?: SseRequestOptions,
  ): Promise<void> {
    const method = (options?.method ?? 'GET') as Method;
    const axiosConfig = await this.client.resolveRequestConfig(url, method);
    const headers = new Headers(axiosConfig.headers as HeadersInit);
    new Headers(options?.headers).forEach((value, key) =>
      headers.set(key, value),
    );
    if (!headers.has('Accept')) headers.set('Accept', 'text/event-stream');

    const requestMethod = method.toUpperCase();
    const requestUrl =
      !options?.body && ['GET', 'HEAD'].includes(requestMethod)
        ? appendQuery(joinUrl(this.client.getBaseUrl(), url), data)
        : joinUrl(this.client.getBaseUrl(), url);
    let body =
      ['GET', 'HEAD'].includes(requestMethod) && !options?.body
        ? undefined
        : (options?.body ?? (data as BodyInit | null | undefined));
    const contentType = headers.get('Content-Type')?.toLowerCase() ?? '';
    if (
      body &&
      typeof body === 'object' &&
      !(body instanceof ArrayBuffer) &&
      !(body instanceof Blob) &&
      !(body instanceof FormData) &&
      !(body instanceof URLSearchParams) &&
      contentType.includes('application/json')
    ) {
      body = JSON.stringify(body);
    }

    const response = await fetch(requestUrl, {
      ...options,
      body,
      headers,
      method,
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`, {
        cause: response,
      });
    }
    if (!response.body) throw new Error('No reader');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        const content = decoder.decode(value, { stream: !done });
        // 兼容旧服务端返回的纯文本 chunk；标准 SSE 则等待空行后再派发事件。
        if (
          !content.includes('\n') &&
          !buffer &&
          !content.startsWith('data:')
        ) {
          if (content) options?.onMessage?.(content);
          if (done) break;
          continue;
        }
        buffer += content;
        const blocks = buffer.split(/\r?\n\r?\n/u);
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          const event = parseEvent(block);
          if (!event) continue;
          options?.onEvent?.(event);
          options?.onMessage?.(event.data);
        }
        if (done) break;
      }
      const event = parseEvent(buffer);
      if (event) {
        options?.onEvent?.(event);
        options?.onMessage?.(event.data);
      }
      options?.onEnd?.();
    } finally {
      reader.releaseLock();
    }
  }
}

export { SSE };
