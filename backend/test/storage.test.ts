import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeRecording } from './fixtures.js';
import { JsonlRecordingStorage } from '../src/storage/jsonl.js';

let directory: string;
let file: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'apiharbor-storage-'));
  file = path.join(directory, 'recordings.jsonl');
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

describe('JsonlRecordingStorage', () => {
  it('creates an empty file on first init', async () => {
    const storage = new JsonlRecordingStorage(file);
    await storage.init();
    expect(await readFile(file, 'utf8')).toBe('');
    expect(await storage.count()).toBe(0);
  });

  it('appends recordings as one JSON line each', async () => {
    const storage = new JsonlRecordingStorage(file);
    await storage.init();
    await storage.add(makeRecording('a'));
    await storage.add(makeRecording('b'));

    const lines = (await readFile(file, 'utf8')).trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0]!)).toMatchObject({ id: 'a' });
  });

  it('reloads recordings after restart and resolves by id', async () => {
    const first = new JsonlRecordingStorage(file);
    await first.init();
    await first.add(makeRecording('saved'));

    const restarted = new JsonlRecordingStorage(file);
    await restarted.init();
    expect(await restarted.count()).toBe(1);
    expect(await restarted.getById('saved')).toMatchObject({ id: 'saved' });
    expect(await restarted.getById('missing')).toBeNull();
  });

  it('lists newest first and filters by workflow', async () => {
    const storage = new JsonlRecordingStorage(file);
    await storage.init();
    await storage.add(makeRecording('old', { timestamp: '2026-01-01T00:00:00.000Z' }));
    await storage.add(
      makeRecording('new', {
        workflowId: 'other-flow',
        timestamp: '2026-02-01T00:00:00.000Z',
      }),
    );

    expect((await storage.list()).map((item) => item.id)).toEqual(['new', 'old']);
    expect((await storage.list({ workflowId: 'checkout-flow' })).map((item) => item.id)).toEqual([
      'old',
    ]);
    expect((await storage.list({ limit: 1 })).map((item) => item.id)).toEqual(['new']);
    expect((await storage.list({ offset: 1 })).map((item) => item.id)).toEqual(['old']);
  });

  it('skips corrupt lines without losing valid recordings', async () => {
    await writeFile(file, `not json\n${JSON.stringify(makeRecording('good'))}\n`, 'utf8');
    const storage = new JsonlRecordingStorage(file);
    await storage.init();
    expect(await storage.count()).toBe(1);
    expect(await storage.getById('good')).not.toBeNull();
  });
});
