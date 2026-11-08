import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    fileCenter: 'File center',
  },
  systemFile: {
    appId: 'Application ID',
    checksum: 'Checksum',
    cleaned: 'Cleaned {count} record(s){more}',
    cleanedMore: ', more remain for another batch',
    cleanup: 'Clean up files',
    cleanupBefore: 'Delete files older than',
    cleanupHint:
      'Cleanup runs in batches by file kind and cutoff time, and the cutoff must be in the past. Only file metadata is removed here; whether physical objects are deleted too is reported by the result.',
    cleanupLimit: 'Max deletions per batch',
    cleanupSubmit: 'Run cleanup',
    createdAt: 'Uploaded at',
    deleteConfirm:
      'After deletion the record no longer appears in the file center; whether the physical object is deleted depends on the storage driver.',
    deleteTitle: 'Delete file "{name}"?',
    deleted: 'File "{name}" was deleted',
    detail: 'File detail',
    drive: 'Storage driver',
    driveAll: 'All drivers',
    empty: 'No matching files',
    extension: 'Extension',
    filterAppId: 'Application ID',
    filterName: 'File name',
    kind: 'Kind',
    kindAll: 'All kinds',
    kindAudio: 'Audio',
    kindDoc: 'Document',
    kindHint:
      'The backend accepts only these six kinds; pick the one matching the file.',
    kindImage: 'Image',
    kindOther: 'Other',
    kindVideo: 'Video',
    kindZip: 'Archive',
    mimeType: 'MIME type',
    name: 'File name',
    owner: 'Owner',
    pickFile: 'Pick a file',
    reset: 'Reset',
    search: 'Search',
    size: 'Size',
    status: 'Status',
    statusEnabled: 'Normal',
    statusOther: 'Other status',
    summary: '{total} files',
    upload: 'Upload file',
    uploadSubmit: 'Start upload',
    uploaded: 'File "{name}" was uploaded',
    url: 'URL',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
