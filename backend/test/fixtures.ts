import type { Recording } from '../src/models/recording.js';
import type { CreateRecordingInput } from '../src/schemas/recording.js';

export function validInput(overrides: Partial<CreateRecordingInput> = {}): CreateRecordingInput {
  return {
    workflowId: 'checkout-flow',
    method: 'POST',
    url: 'https://api.example.test/v1/orders',
    request: {
      headers: { 'content-type': 'application/json' },
      body: '{"sku":"ABC-123"}',
    },
    response: {
      headers: { 'content-type': 'application/json' },
      body: '{"id":"ord_1"}',
    },
    statusCode: 201,
    durationMs: 142,
    ...overrides,
  };
}

export function makeRecording(id: string, overrides: Partial<Recording> = {}): Recording {
  return {
    id,
    workflowId: 'checkout-flow',
    method: 'GET',
    url: 'https://api.example.test/v1/products',
    request: { headers: {} },
    response: { headers: {} },
    statusCode: 200,
    durationMs: 35,
    timestamp: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}
