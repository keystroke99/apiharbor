import type { Recording, RecordingListResponse, RecordingStats } from './types';

const baseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

async function get<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, { headers: { Accept: 'application/json' } });
  } catch {
    throw new Error('Cannot reach the APIHARBOR backend. Is it running?');
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      // Keep the status-based message.
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export const api = {
  getStats: () => get<RecordingStats>('/api/stats'),
  listRecordings: () => get<RecordingListResponse>('/api/recordings'),
  getRecording: (id: string) =>
    get<Recording>(`/api/recordings/${encodeURIComponent(id)}`),
};
