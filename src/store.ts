import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export type JobStatus = 'pending' | 'running' | 'done' | 'failed';

export const STATUSES: readonly JobStatus[] = ['pending', 'running', 'done', 'failed'];

export interface CaptionJob {
  id: string;
  image: string;
  status: JobStatus;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  note: string;
}

export interface QueueFile {
  version: number;
  jobs: CaptionJob[];
}

export function emptyQueue(): QueueFile {
  return { version: 1, jobs: [] };
}

export function isStatus(value: string): value is JobStatus {
  return (STATUSES as readonly string[]).includes(value);
}

export function loadQueue(path: string): QueueFile {
  const full = resolve(path);
  if (!existsSync(full)) {
    return emptyQueue();
  }
  const raw = readFileSync(full, 'utf8').trim();
  if (raw.length === 0) {
    return emptyQueue();
  }
  const parsed = JSON.parse(raw) as Partial<QueueFile>;
  const jobs = Array.isArray(parsed.jobs) ? parsed.jobs : [];
  const version = typeof parsed.version === 'number' ? parsed.version : 1;
  return { version, jobs };
}

export function saveQueue(path: string, queue: QueueFile): void {
  const full = resolve(path);
  mkdirSync(dirname(full), { recursive: true });
  const tmp = `${full}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(queue, null, 2)}\n`, 'utf8');
  renameSync(tmp, full);
}
