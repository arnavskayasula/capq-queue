import { createHash } from 'node:crypto';

import type { CaptionJob, JobStatus, QueueFile } from './store.ts';

export interface AddResult {
  added: CaptionJob[];
  skipped: string[];
}

export interface ListOptions {
  status?: JobStatus;
  limit?: number;
}

export function jobId(image: string): string {
  return createHash('sha1').update(image).digest('hex').slice(0, 10);
}

export function addJobs(queue: QueueFile, images: string[], now: string): AddResult {
  const seen = new Set(queue.jobs.map((job) => job.image));
  const added: CaptionJob[] = [];
  const skipped: string[] = [];
  for (const image of images) {
    const normalized = image.trim();
    if (normalized.length === 0 || seen.has(normalized)) {
      skipped.push(normalized);
      continue;
    }
    seen.add(normalized);
    added.push({
      id: jobId(normalized),
      image: normalized,
      status: 'pending',
      attempts: 0,
      createdAt: now,
      updatedAt: now,
      note: '',
    });
  }
  queue.jobs.push(...added);
  return { added, skipped };
}

export function listJobs(queue: QueueFile, options: ListOptions = {}): CaptionJob[] {
  let jobs = queue.jobs.slice();
  if (options.status !== undefined) {
    jobs = jobs.filter((job) => job.status === options.status);
  }
  jobs.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  if (options.limit !== undefined) {
    jobs = jobs.slice(0, options.limit);
  }
  return jobs;
}

export function setStatus(
  queue: QueueFile,
  target: string,
  status: JobStatus,
  now: string,
  note?: string,
): CaptionJob | null {
  const job = queue.jobs.find((item) => item.id === target || item.image === target);
  if (job === undefined) {
    return null;
  }
  if (status === 'running') {
    job.attempts += 1;
  }
  job.status = status;
  job.updatedAt = now;
  if (note !== undefined) {
    job.note = note;
  }
  return job;
}

export function summarize(queue: QueueFile): Record<JobStatus, number> {
  const counts: Record<JobStatus, number> = { pending: 0, running: 0, done: 0, failed: 0 };
  for (const job of queue.jobs) {
    counts[job.status] += 1;
  }
  return counts;
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const CSV_HEADER: string[] = [
  'id',
  'image',
  'status',
  'attempts',
  'created_at',
  'updated_at',
  'note',
];

export function toCsv(queue: QueueFile): string {
  const rows = queue.jobs.map((job) => [
    job.id,
    job.image,
    job.status,
    job.attempts,
    job.createdAt,
    job.updatedAt,
    job.note,
  ]);
  const lines = [CSV_HEADER, ...rows].map((row) => row.map(csvCell).join(','));
  return `${lines.join('\n')}\n`;
}
