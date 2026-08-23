import type { RequestClient } from '../request-client';
import type {
  RequestClientConfig,
  RequestResponse,
  ResponseReturnMode,
} from '../types';

type DownloadRequestConfig = Omit<RequestClientConfig, 'responseReturn'> & {
  responseReturn?: 'body' | 'raw';
};

class FileDownloader<DefaultMode extends ResponseReturnMode> {
  constructor(private readonly client: RequestClient<DefaultMode>) {}

  public download(
    url: string,
    config: DownloadRequestConfig & { responseReturn: 'raw' },
  ): Promise<RequestResponse<Blob>>;
  public download(
    url: string,
    config?: DownloadRequestConfig & { responseReturn?: 'body' },
  ): Promise<Blob>;
  public download(
    url: string,
    config?: DownloadRequestConfig,
  ): Promise<Blob | RequestResponse<Blob>> {
    const finalConfig = {
      method: 'GET',
      responseReturn: 'body',
      ...config,
      responseType: 'blob',
    } as DownloadRequestConfig;
    return this.client.request<Blob, 'body' | 'raw'>(url, finalConfig);
  }
}

export type { DownloadRequestConfig };
export { FileDownloader };
