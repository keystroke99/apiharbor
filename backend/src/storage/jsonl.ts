import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Recording } from '../models/recording.js';
import { logger } from '../logger.js';
import type { ListRecordingsOptions, RecordingStorage } from './storage.js';

/** Append-only JSONL store with an in-memory index for fast reads. */
export class JsonlRecordingStorage implements RecordingStorage {
  private readonly recordings = new Map<string, Recording>();

  constructor(private readonly filePath: string) {}

  async init(): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });

    let contents: string;
    try {
      contents = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        await writeFile(this.filePath, '', 'utf8');
        return;
      }
      throw error;
    }

    contents.split('\n').forEach((line, index) => {
      if (!line.trim()) return;
      try {
        const recording = JSON.parse(line) as Recording;
        if (typeof recording?.id !== 'string') throw new Error('missing id');
        this.recordings.set(recording.id, recording);
      } catch (error) {
        logger.warn({ error, line: index + 1, filePath: this.filePath }, 'Skipping corrupt JSONL line');
      }
    });
  }

  async add(recording: Recording): Promise<Recording> {
    await appendFile(this.filePath, `${JSON.stringify(recording)}\n`, 'utf8');
    this.recordings.set(recording.id, recording);
    return recording;
  }

  async getById(id: string): Promise<Recording | null> {
    return this.recordings.get(id) ?? null;
  }

  async list(options: ListRecordingsOptions = {}): Promise<Recording[]> {
    let items = [...this.recordings.values()];

    if (options.workflowId) {
      items = items.filter((recording) => recording.workflowId === options.workflowId);
    }

    items.sort((a, b) => b.timestamp.localeCompare(a.timestamp) || b.id.localeCompare(a.id));

    if (options.offset) items = items.slice(options.offset);
    if (options.limit !== undefined) items = items.slice(0, options.limit);
    return items;
  }

  async count(): Promise<number> {
    return this.recordings.size;
  }
}
