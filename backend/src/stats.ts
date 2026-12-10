import type { Recording } from './models/recording.js';

export interface RecordingStats {
  totalRecordings: number;
  workflowCount: number;
  averageDurationMs: number;
  successRate: number;
  lastRecordingAt: string | null;
  statusCounts: Record<string, number>;
  methodCounts: Record<string, number>;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function computeStats(recordings: Recording[]): RecordingStats {
  const workflows = new Set<string>();
  const statusCounts: Record<string, number> = {};
  const methodCounts: Record<string, number> = {};
  let totalDuration = 0;
  let successful = 0;
  let lastRecordingAt: string | null = null;

  for (const recording of recordings) {
    workflows.add(recording.workflowId);
    statusCounts[String(recording.statusCode)] = (statusCounts[String(recording.statusCode)] ?? 0) + 1;
    methodCounts[recording.method] = (methodCounts[recording.method] ?? 0) + 1;
    totalDuration += recording.durationMs;
    if (recording.statusCode >= 200 && recording.statusCode < 300) successful += 1;
    if (!lastRecordingAt || recording.timestamp > lastRecordingAt) lastRecordingAt = recording.timestamp;
  }

  return {
    totalRecordings: recordings.length,
    workflowCount: workflows.size,
    averageDurationMs: recordings.length ? round(totalDuration / recordings.length, 1) : 0,
    successRate: recordings.length ? round(successful / recordings.length, 4) : 0,
    lastRecordingAt,
    statusCounts: Object.fromEntries(Object.entries(statusCounts).sort(([a], [b]) => a.localeCompare(b))),
    methodCounts: Object.fromEntries(Object.entries(methodCounts).sort(([a], [b]) => a.localeCompare(b))),
  };
}
