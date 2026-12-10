export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export interface RequestDetails {
  headers: Record<string, string>;
  query?: Record<string, string>;
  body?: string | null;
}

export interface ResponseDetails {
  headers: Record<string, string>;
  body?: string | null;
}

/** A single captured HTTP interaction, persisted as one JSONL line. */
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
