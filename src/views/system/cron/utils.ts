import {
  CronExecutionStatus,
  CronRunStatus,
  CronSyncStatus,
} from '@/api/core/cron';

type BadgeTone = 'danger' | 'info' | 'muted' | 'success' | 'warning';

/** 后端 `createdAt` 是 Unix 秒，`startedAtMs` 才是毫秒，两者不能共用一个格式化函数。 */
function pad(input: number): string {
  return String(input).padStart(2, '0');
}

export function formatUnixSeconds(value?: number): string {
  if (!value) return '—';
  const date = new Date(value * 1000);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds(),
  )}`;
}

export function formatUnixMs(value?: number): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds(),
  )}`;
}

export function formatDuration(value?: number): string {
  if (!value || value < 0) return '—';
  if (value < 1000) return `${value} ms`;
  return `${(value / 1000).toFixed(2)} s`;
}

export function policyLabelKey(policy: number): string {
  switch (policy) {
    case 1:
      return 'systemCron.policySame';
    case 2:
      return 'systemCron.policySingle';
    case 3:
      return 'systemCron.policyOnce';
    case 4:
      return 'systemCron.policyTimes';
    default:
      return 'systemCron.policyUnknown';
  }
}

export function executionStatusMeta(status: number): {
  key: string;
  tone: BadgeTone;
} {
  switch (status) {
    case CronExecutionStatus.Pending:
      return { key: 'systemCron.statusPending', tone: 'info' };
    case CronExecutionStatus.Processing:
      return { key: 'systemCron.statusProcessing', tone: 'info' };
    case CronExecutionStatus.Succeeded:
      return { key: 'systemCron.statusSucceeded', tone: 'success' };
    case CronExecutionStatus.Failed:
      return { key: 'systemCron.statusFailed', tone: 'danger' };
    case CronExecutionStatus.TimedOut:
      return { key: 'systemCron.statusTimedOut', tone: 'danger' };
    case CronExecutionStatus.Canceled:
      return { key: 'systemCron.statusCanceled', tone: 'muted' };
    default:
      return { key: 'systemCron.statusUnknown', tone: 'warning' };
  }
}

export function runStatusMeta(status: number): {
  key: string;
  tone: BadgeTone;
} {
  switch (status) {
    case CronRunStatus.Processing:
      return { key: 'systemCron.statusProcessing', tone: 'info' };
    case CronRunStatus.Succeeded:
      return { key: 'systemCron.statusSucceeded', tone: 'success' };
    case CronRunStatus.Failed:
      return { key: 'systemCron.statusFailed', tone: 'danger' };
    default:
      return { key: 'systemCron.statusUnknown', tone: 'warning' };
  }
}

export function syncStatusMeta(status: number): {
  key: string;
  tone: BadgeTone;
} {
  switch (status) {
    case CronSyncStatus.Pending:
      return { key: 'systemCron.syncPending', tone: 'info' };
    case CronSyncStatus.Processing:
      return { key: 'systemCron.syncProcessing', tone: 'info' };
    case CronSyncStatus.Applied:
      return { key: 'systemCron.syncApplied', tone: 'success' };
    case CronSyncStatus.Failed:
      return { key: 'systemCron.syncFailed', tone: 'danger' };
    default:
      return { key: 'systemCron.syncSuperseded', tone: 'muted' };
  }
}

/** 生成满足后端 8–64 位字母数字标点约束的人工执行幂等键。 */
export function createRequestKey(): string {
  return `manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
