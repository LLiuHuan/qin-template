import type { RequestClient } from '../request-client';
import type { RequestClientConfig, RequestResponse } from '../types';

type DownloadRequestConfig = Omit<RequestClientConfig, 'responseReturn'> & {
  responseReturn?: 'body' | 'raw';
};

class FileDownloader {
  constructor(private readonly client: RequestClient) {}

  public download(
    url: string,
    config: DownloadRequestConfig & { responseReturn: 'raw' },
  ): Promise<RequestResponse<Blob>>;
  public download(
    url: string,
    config?: DownloadRequestConfig & { responseReturn?: 'body' },
  ): Promise<Blob>;
  public download<T = Blob>(
    url: string,
    config?: DownloadRequestConfig,
  ): Promise<T> {
    const finalConfig = {
      method: 'GET',
      responseReturn: 'body',
      ...config,
      responseType: 'blob',
    } as DownloadRequestConfig;
    return this.client.request<T>(url, finalConfig);
  }
}

export type { DownloadRequestConfig };
export { FileDownloader };
