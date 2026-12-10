export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export interface RequestDetails {
  headers: Record<string, string>;
  query?: Record<string, string>;
  body?: string | null;
}

export interface ResponseDetails {
  headers: Record<string, string>;
  body?: string | null;
}

export interface Recording {
  id: string;
  workflowId: string;
  method: HttpMethod;
  url: string;
  request: RequestDetails;
  response: ResponseDetails;
  statusCode: number;
  durationMs: number;
  timestamp: string;
}

export interface RecordingListResponse {
  recordings: Recording[];
  total: number;
}

export interface RecordingStats {
  totalRecordings: number;
  workflowCount: number;
  averageDurationMs: number;
  successRate: number;
  lastRecordingAt: string | null;
  statusCounts: Record<string, number>;
  methodCounts: Record<string, number>;
}
