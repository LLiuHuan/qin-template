import type { RequestClient } from '../request-client';
import type {
  RequestClientConfig,
  RequestResult,
  ResponseReturnMode,
} from '../types';

type UploadValue = Blob | boolean | number | string | null | undefined;
type UploadData = Record<string, UploadValue | UploadValue[]> & { file: Blob };

function appendValue(formData: FormData, key: string, value: UploadValue) {
  if (value === undefined || value === null) return;
  formData.append(key, value instanceof Blob ? value : String(value));
}

class FileUploader<DefaultMode extends ResponseReturnMode> {
  constructor(private readonly client: RequestClient<DefaultMode>) {}

  public upload<T = unknown, Mode extends ResponseReturnMode = DefaultMode>(
    url: string,
    data: UploadData,
    config?: RequestClientConfig<unknown, Mode>,
  ): Promise<RequestResult<T, Mode>> {
    const formData = new FormData();
    for (const [key, value] of Object.entries(data)) {
      if (Array.isArray(value)) {
        value.forEach((item, index) =>
          appendValue(formData, `${key}[${index}]`, item),
        );
      } else {
        appendValue(formData, key, value);
      }
    }

    return this.client.post<T, Mode>(url, formData, {
      ...config,
      // Axios 浏览器适配器会在该值存在时自动补 multipart boundary。
      headers: {
        'Content-Type': 'multipart/form-data',
        ...(config?.headers as Record<string, string> | undefined),
      },
    });
  }
}

export type { UploadData, UploadValue };
export { FileUploader };
