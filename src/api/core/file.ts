import { requestClient } from '@/api/request';

const FILE_BASE_URL = '/admin/files';

/**
 * 文件分类取值，与后端 `storager.KindSlice` 保持一致。
 * 上传时必须显式提交其中一个值，后端只接受这六种。
 */
const FileKind = {
  Audio: 'audio',
  Doc: 'doc',
  Image: 'image',
  Other: 'other',
  Video: 'video',
  Zip: 'zip',
} as const;

/** 存储驱动取值，与后端 `consts.UploadDrive*` 保持一致。 */
const FileDrive = {
  Cos: 'cos',
  Local: 'local',
  Minio: 'minio',
  Oss: 'oss',
  QiNiu: 'qiniu',
  UCloud: 'ucloud',
} as const;

/** 后端状态码：1 启用（正常），与 `consts.StatusEnabled` 一致。 */
const FileStatus = {
  Enabled: 1,
} as const;

/** 文件列表行，对应后端 `sysin.FileSummaryModel`，不含内部存储路径。 */
interface FileSummary {
  appId: string;
  createdAt?: string;
  drive: string;
  extension: string;
  id: number;
  kind: string;
  mimeType: string;
  name: string;
  ownerId: number;
  size: number;
  sizeText: string;
  status: number;
  updatedAt?: string;
  url: string;
}

/** 文件详情在摘要之外多一个校验码。 */
interface FileDetail extends FileSummary {
  checksum: string;
}

interface FileListParams {
  appId?: string;
  drive?: string;
  kind?: string;
  name?: string;
  ownerId?: number;
  page?: number;
  pageSize?: number;
  status?: number;
}

interface FileListResult {
  list: FileSummary[];
  page: number;
  pageCount: number;
  pageSize: number;
  totalCount: number;
}

interface FileCleanupResult {
  deletedMetadata: number;
  hasMore: boolean;
  physicalObjectsDeleted: boolean;
}

interface FileCleanupPayload {
  before: number;
  kind: string;
  limit?: number;
}

const FileAPI = {
  /** 查询文件元数据分页列表。 */
  async getFileListApi(params: FileListParams = {}): Promise<FileListResult> {
    const result = await requestClient.get<Partial<FileListResult>>(
      FILE_BASE_URL,
      { params },
    );
    return {
      list: result?.list ?? [],
      page: result?.page ?? 1,
      pageCount: result?.pageCount ?? 0,
      pageSize: result?.pageSize ?? params.pageSize ?? 10,
      totalCount: result?.totalCount ?? 0,
    };
  },

  async getFileDetailApi(id: number): Promise<FileDetail> {
    return requestClient.get<FileDetail>(`${FILE_BASE_URL}/detail`, {
      params: { id },
    });
  },

  /** 上传单个文件；kind 必须是后端认可的六种分类之一。 */
  async uploadFileApi(file: File, kind: string): Promise<FileDetail> {
    return requestClient.upload<FileDetail>(`${FILE_BASE_URL}/upload`, {
      file,
      kind,
    });
  },

  /** 转存远程文件：后端下载链接后写入当前存储，不接受任意本地路径。 */
  async transferFileApi(url: string, kind: string): Promise<FileDetail> {
    return requestClient.post<FileDetail>(`${FILE_BASE_URL}/transfer`, {
      kind,
      url,
    });
  },

  /** 按明确 ID 集合删除文件元数据；后端拒绝空集合与超大批次。 */
  async deleteFilesApi(ids: number[]): Promise<void> {
    await requestClient.delete(FILE_BASE_URL, { data: { ids } });
  },

  /** 按分类与截止时间分批清理；后端要求截止时间早于当前时间且有批次上限。 */
  async cleanupFilesApi(
    payload: FileCleanupPayload,
  ): Promise<FileCleanupResult> {
    const result = await requestClient.post<Partial<FileCleanupResult>>(
      `${FILE_BASE_URL}/cleanup`,
      payload,
    );
    return {
      deletedMetadata: result?.deletedMetadata ?? 0,
      hasMore: result?.hasMore ?? false,
      physicalObjectsDeleted: result?.physicalObjectsDeleted ?? false,
    };
  },
};

export default FileAPI;
export { FileDrive, FileKind, FileStatus };
export type {
  FileCleanupPayload,
  FileCleanupResult,
  FileDetail,
  FileListParams,
  FileListResult,
  FileSummary,
};
