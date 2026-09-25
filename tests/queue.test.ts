import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { addJobs, listJobs, setStatus, summarize, toCsv } from '../src/queue.ts';
import type { QueueFile } from '../src/store.ts';
import { emptyQueue, isStatus, loadQueue, saveQueue } from '../src/store.ts';

const NOW = '2024-03-01T09:00:00.000Z';

function seeded(): QueueFile {
  const queue = emptyQueue();
  addJobs(queue, ['img/a.png', 'img/b.png'], NOW);
  return queue;
}

test('addJobs skips duplicates and blanks', () => {
  const queue = emptyQueue();
  const result = addJobs(queue, ['img/a.png', 'img/a.png', '  '], NOW);
  assert.equal(result.added.length, 1);
  assert.equal(result.skipped.length, 2);
  assert.equal(queue.jobs[0].status, 'pending');
});

test('job ids stay stable for the same path', () => {
  const first = addJobs(emptyQueue(), ['img/a.png'], NOW).added[0];
  const second = addJobs(emptyQueue(), ['img/a.png'], NOW).added[0];
  assert.equal(first.id, second.id);
  assert.equal(first.id.length, 10);
});

test('listJobs filters by status and respects limit', () => {
  const queue = seeded();
  setStatus(queue, 'img/a.png', 'done', NOW);
  assert.equal(listJobs(queue, { status: 'done' }).length, 1);
  assert.equal(listJobs(queue, { limit: 1 }).length, 1);
  assert.equal(listJobs(queue).length, 2);
});

test('setStatus counts attempts on running', () => {
  const queue = seeded();
  const job = setStatus(queue, 'img/a.png', 'running', NOW);
  assert.ok(job);
  assert.equal(job.attempts, 1);
  assert.equal(setStatus(queue, 'missing.png', 'done', NOW), null);
});

test('summarize counts every status', () => {
  const queue = seeded();
  setStatus(queue, 'img/a.png', 'failed', NOW);
  const counts = summarize(queue);
  assert.equal(counts.failed, 1);
  assert.equal(counts.pending, 1);
  assert.equal(counts.done, 0);
});

test('toCsv quotes notes containing commas', () => {
  const queue = seeded();
  setStatus(queue, 'img/a.png', 'done', NOW, 'caption, reviewed');
  const lines = toCsv(queue).trim().split('\n');
  assert.equal(lines[0], 'id,image,status,attempts,created_at,updated_at,note');
  assert.match(lines[1], /"caption, reviewed"/);
});

test('store round trip keeps jobs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'capq-'));
  const path = join(dir, 'nested', 'q.json');
  saveQueue(path, seeded());
  assert.equal(loadQueue(path).jobs.length, 2);
  assert.match(readFileSync(path, 'utf8'), /"version": 1/);
});

test('missing store loads as empty', () => {
  const queue = loadQueue(join(tmpdir(), 'capq-missing', 'q.json'));
  assert.deepEqual(queue.jobs, []);
  assert.equal(isStatus('running'), true);
  assert.equal(isStatus('paused'), false);
});
