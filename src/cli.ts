#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import { addJobs, listJobs, setStatus, summarize, toCsv } from './queue.ts';
import type { JobStatus } from './store.ts';
import { isStatus, loadQueue, saveQueue } from './store.ts';

const USAGE = [
  'capq <command> [options]',
  '',
  'commands:',
  '  add <image...>     queue image paths',
  '  list               print queued jobs',
  '  set <id> <status>  move a job to another status',
  '  summary            print per-status counts',
  '  export             write the queue as CSV',
].join('\n');

function timestamp(): string {
  return new Date().toISOString();
}

function parseLimit(raw: string | undefined): number | undefined | null {
  if (raw === undefined) {
    return undefined;
  }
  const value = Number.parseInt(raw, 10);
  if (Number.isNaN(value) || value < 0) {
    return null;
  }
  return value;
}

export function main(argv: string[]): number {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        store: { type: 'string', default: 'q.json' },
        status: { type: 'string' },
        limit: { type: 'string' },
        out: { type: 'string' },
      },
    });
  } catch (error) {
    console.error(String(error));
    return 1;
  }

  const storePath = parsed.values.store ?? 'q.json';
  const [command, ...rest] = parsed.positionals;
  const queue = loadQueue(storePath);

  switch (command) {
    case 'add': {
      if (rest.length === 0) {
        console.error('capq add needs at least one image path');
        return 1;
      }
      const result = addJobs(queue, rest, timestamp());
      saveQueue(storePath, queue);
      for (const job of result.added) {
        console.log(`queued ${job.id} ${job.image}`);
      }
      for (const image of result.skipped) {
        console.log(`skipped ${image}`);
      }
      return 0;
    }
    case 'list': {
      const status = parsed.values.status;
      if (status !== undefined && !isStatus(status)) {
        console.error(`unknown status: ${status}`);
        return 1;
      }
      const limit = parseLimit(parsed.values.limit);
      if (limit === null) {
        console.error(`invalid limit: ${parsed.values.limit}`);
        return 1;
      }
      const jobs = listJobs(queue, { status: status as JobStatus | undefined, limit });
      for (const job of jobs) {
        console.log(`${job.id}  ${job.status.padEnd(7)}  ${job.image}`);
      }
      return 0;
    }
    case 'set': {
      const [target, status] = rest;
      if (target === undefined || status === undefined) {
        console.error('capq set needs a job id and a status');
        return 1;
      }
      if (!isStatus(status)) {
        console.error(`unknown status: ${status}`);
        return 1;
      }
      const job = setStatus(queue, target, status, timestamp());
      if (job === null) {
        console.error(`no job matches: ${target}`);
        return 2;
      }
      saveQueue(storePath, queue);
      console.log(`${job.id} -> ${job.status}`);
      return 0;
    }
    case 'summary': {
      for (const [status, count] of Object.entries(summarize(queue))) {
        console.log(`${status}\t${count}`);
      }
      return 0;
    }
    case 'export': {
      const out = parsed.values.out ?? 'jobs.csv';
      writeFileSync(out, toCsv(queue), 'utf8');
      console.log(`wrote ${queue.jobs.length} rows to ${out}`);
      return 0;
    }
    default: {
      console.log(USAGE);
      return command === undefined || command === 'help' ? 0 : 1;
    }
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
