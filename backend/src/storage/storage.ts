import type { Recording } from '../models/recording.js';

export interface ListRecordingsOptions {
  workflowId?: string;
  limit?: number;
  offset?: number;
}

/** Persistence contract. Swap this implementation without touching routes. */
export interface RecordingStorage {
  init(): Promise<void>;
  add(recording: Recording): Promise<Recording>;
  getById(id: string): Promise<Recording | null>;
  list(options?: ListRecordingsOptions): Promise<Recording[]>;
  count(): Promise<number>;
}
