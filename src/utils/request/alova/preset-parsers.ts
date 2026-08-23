interface AlovaFetchJsonParserOptions {
  codeField?: string;
  dataField?: ((body: Record<string, unknown>) => unknown) | string;
  responseReturn?: 'body' | 'data';
  successCode?: ((code: unknown) => boolean) | number | string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getResponseMessage(body: unknown): string {
  if (typeof body === 'string') return body.trim().slice(0, 200);
  if (!isRecord(body)) return '';
  const message = [body.message, body.error].find(
    (value): value is string =>
      typeof value === 'string' && value.trim().length > 0,
  );
  return message?.trim().slice(0, 200) ?? '';
}

class AlovaResponseError extends Error {
  public readonly body: unknown;
  public readonly code: unknown;
  public readonly response: Response;

  constructor(
    message: string,
    response: Response,
    body?: unknown,
    code?: unknown,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'AlovaResponseError';
    this.body = body;
    this.code = code;
    this.response = response;
  }
}

async function readResponseBody(
  response: Response,
): Promise<{ body: unknown; isJson: boolean }> {
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
  const isJson = contentType.includes('json');
  if (response.status === 204 || response.status === 205) {
    return { body: undefined, isJson };
  }
  const text = await response.text();
  if (!text.trim()) return { body: undefined, isJson };
  if (!isJson) return { body: text, isJson };
  try {
    return { body: JSON.parse(text), isJson };
  } catch (error) {
    throw new AlovaResponseError(
      'Invalid JSON response',
      response,
      undefined,
      undefined,
      { cause: error },
    );
  }
}

/**
 * 为默认 fetch 适配器创建 JSON 响应解析器。
 *
 * 解析器同时检查 HTTP 状态和常见 `{ code, data, message }` 业务协议；协议不同
 * 时可调整字段或传入 successCode 函数，而无需改动 AlovaClient。
 */
function createAlovaFetchJsonParser({
  codeField = 'code',
  dataField = 'data',
  responseReturn = 'data',
  successCode = 0,
}: AlovaFetchJsonParserOptions = {}) {
  return async (response: Response): Promise<unknown> => {
    const { body, isJson } = await readResponseBody(response);
    if (!response.ok) {
      throw new AlovaResponseError(
        getResponseMessage(body) || `Request failed (${response.status})`,
        response,
        body,
      );
    }
    if (body === undefined) return undefined;
    if (!isJson) {
      throw new AlovaResponseError('Expected a JSON response', response, body);
    }
    if (responseReturn === 'body') return body;
    if (!isRecord(body)) {
      throw new AlovaResponseError('Invalid business response', response, body);
    }

    const code = body[codeField];
    const successful =
      typeof successCode === 'function'
        ? successCode(code)
        : code === successCode;
    if (!successful) {
      throw new AlovaResponseError(
        getResponseMessage(body) || 'Business request failed',
        response,
        body,
        code,
      );
    }
    return typeof dataField === 'function' ? dataField(body) : body[dataField];
  };
}

export { AlovaResponseError, createAlovaFetchJsonParser };
export type { AlovaFetchJsonParserOptions };
