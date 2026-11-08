import { afterEach, describe, expect, it, vi } from 'vitest';

import { RequestClient } from '@/utils/request';

function createStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('requestClient.requestSSE', () => {
  it('跨网络分块解析完整 SSE 事件，并复用请求拦截器', async () => {
    const fetchMock = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
      Promise.resolve(
        new Response(
          createStream([
            'id: 7\neve',
            'nt: update\ndata: first\n',
            'data: second\n\n',
          ]),
          { headers: { 'Content-Type': 'text/event-stream;charset=utf-8' } },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const client = new RequestClient({
      baseURL: 'https://api.example.test',
      withCredentials: true,
    });
    client.addRequestInterceptor({
      fulfilled(config) {
        config.headers.Authorization = 'Bearer test-token';
        return config;
      },
    });
    const onEnd = vi.fn();
    const onEvent = vi.fn();
    const onMessage = vi.fn();

    await client.requestSSE(
      '/events',
      { query: 'hello world' },
      {
        onEnd,
        onEvent,
        onMessage,
      },
    );

    const [url, request] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://api.example.test/events?query=hello+world');
    expect(request?.credentials).toBe('include');
    expect(new Headers(request?.headers).get('Authorization')).toBe(
      'Bearer test-token',
    );
    expect(onEvent).toHaveBeenCalledWith({
      data: 'first\nsecond',
      event: 'update',
      id: '7',
    });
    expect(onMessage).toHaveBeenCalledWith('first\nsecond');
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('post 对象按 JSON 序列化，并允许调用方覆盖请求头', async () => {
    const fetchMock = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
      Promise.resolve(
        new Response(createStream(['done']), {
          headers: { 'Content-Type': 'text/plain' },
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const client = new RequestClient({ baseURL: 'https://api.example.test' });
    const onMessage = vi.fn();

    await client.postSSE(
      '/events',
      { id: 42 },
      { headers: { 'X-Request-Id': 'request-1' }, onMessage },
    );

    const [, request] = fetchMock.mock.calls[0] ?? [];
    expect(request?.body).toBe('{"id":42}');
    expect(new Headers(request?.headers).get('X-Request-Id')).toBe('request-1');
    expect(onMessage).toHaveBeenCalledWith('done');
  });
});
