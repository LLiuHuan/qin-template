import type { Method } from 'axios';
import type { RequestClient } from '../request-client';
import type {
  ResponseReturnMode,
  SseMessage,
  SseRequestOptions,
} from '../types';

function createRequestSignal(
  signal: AbortSignal | null | undefined,
  timeout: number | undefined,
): AbortSignal | undefined {
  const signals = [signal ?? undefined];
  if (timeout && timeout > 0) signals.push(AbortSignal.timeout(timeout));
  const availableSignals = signals.filter(
    (item): item is AbortSignal => item !== undefined,
  );
  if (availableSignals.length === 0) return undefined;
  if (availableSignals.length === 1) return availableSignals[0];
  return AbortSignal.any(availableSignals);
}

function encodeBasicAuthorization(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = '';
  for (const byte of bytes) binary += String.fromCodePoint(byte);
  return `Basic ${btoa(binary)}`;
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

class SSE<DefaultMode extends ResponseReturnMode> {
  constructor(private readonly client: RequestClient<DefaultMode>) {}

  public postSSE(url: string, data?: unknown, options?: SseRequestOptions) {
    return this.requestSSE(url, data, { ...options, method: 'POST' });
  }

  public async requestSSE(
    url: string,
    data?: unknown,
    options?: SseRequestOptions,
  ): Promise<void> {
    const {
      body: optionBody,
      headers: optionHeaders,
      method: optionMethod,
      onEnd,
      onEvent,
      onMessage,
      timeout,
      ...fetchOptions
    } = options ?? {};
    const method = (optionMethod ?? 'GET') as Method;
    const axiosConfig = await this.client.resolveRequestConfig(
      url,
      method,
      data,
    );
    const headers = new Headers(axiosConfig.headers as HeadersInit);
    new Headers(optionHeaders).forEach((value, key) => headers.set(key, value));
    if (!headers.has('Accept')) headers.set('Accept', 'text/event-stream');
    if (axiosConfig.auth && !headers.has('Authorization')) {
      headers.set(
        'Authorization',
        encodeBasicAuthorization(
          axiosConfig.auth.username,
          axiosConfig.auth.password,
        ),
      );
    }

    const requestMethod = String(axiosConfig.method ?? method).toUpperCase();
    // getUri 会复用 Axios 的 baseURL、params 和 paramsSerializer 规则。
    const requestUrl = this.client.instance.getUri(axiosConfig);
    // Fetch 禁止 GET/HEAD 携带 body；这两类请求的数据已由 resolveRequestConfig
    // 放入 params，并由 getUri 序列化。
    let body = ['GET', 'HEAD'].includes(requestMethod)
      ? undefined
      : (optionBody ?? (axiosConfig.data as BodyInit | null | undefined));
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
      ...fetchOptions,
      body,
      credentials:
        fetchOptions.credentials ??
        (axiosConfig.withCredentials ? 'include' : 'same-origin'),
      headers,
      method: requestMethod,
      signal: createRequestSignal(
        fetchOptions.signal ??
          (axiosConfig.signal as AbortSignal | null | undefined),
        timeout,
      ),
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`, {
        cause: response,
      });
    }
    if (!response.body) throw new Error('No reader');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const isEventStream = response.headers
      .get('content-type')
      ?.toLowerCase()
      .includes('text/event-stream');
    let buffer = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        const content = decoder.decode(value, { stream: !done });
        // 纯文本流按网络分块回调；标准 SSE 必须持续缓存到空行，不能根据单个
        // 网络分块猜测格式，否则 `data:` 被拆开时会错误派发残缺消息。
        if (!isEventStream) {
          if (content) onMessage?.(content);
          if (done) break;
          continue;
        }
        buffer += content;
        const blocks = buffer.split(/\r?\n\r?\n/u);
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          const event = parseEvent(block);
          if (!event) continue;
          onEvent?.(event);
          onMessage?.(event.data);
        }
        if (done) break;
      }
      const event = parseEvent(buffer);
      if (event) {
        onEvent?.(event);
        onMessage?.(event.data);
      }
      onEnd?.();
    } finally {
      reader.releaseLock();
    }
  }
}

export { SSE };
