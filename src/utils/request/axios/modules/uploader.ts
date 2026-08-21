import type { RequestClient } from '../request-client';
import type { RequestClientConfig } from '../types';

type UploadValue = Blob | boolean | number | string | null | undefined;
type UploadData = Record<string, UploadValue | UploadValue[]> & { file: Blob };

function appendValue(formData: FormData, key: string, value: UploadValue) {
  if (value === undefined || value === null) return;
  formData.append(key, value instanceof Blob ? value : String(value));
}

class FileUploader {
  constructor(private readonly client: RequestClient) {}

  public upload<T = unknown>(
    url: string,
    data: UploadData,
    config?: RequestClientConfig,
  ): Promise<T> {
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

    return this.client.post<T>(url, formData, {
      ...config,
      // Axios 浏览器适配器会在该值存在时自动补 multipart boundary。
      headers: { 'Content-Type': 'multipart/form-data', ...config?.headers },
    });
  }
}

export type { UploadData, UploadValue };
export { FileUploader };
