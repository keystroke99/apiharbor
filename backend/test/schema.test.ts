import { describe, expect, it } from 'vitest';
import { createRecordingSchema, listRecordingsQuerySchema } from '../src/schemas/recording.js';
import { validInput } from './fixtures.js';

describe('createRecordingSchema', () => {
  it('accepts a valid interaction', () => {
    expect(createRecordingSchema.safeParse(validInput()).success).toBe(true);
  });

  it('applies empty headers by default', () => {
    const parsed = createRecordingSchema.parse({
      ...validInput(),
      request: { body: null },
      response: {},
    });
    expect(parsed.request.headers).toEqual({});
    expect(parsed.response.headers).toEqual({});
  });

  it.each([
    ['missing workflow id', { workflowId: '' }],
    ['unknown http method', { method: 'FETCH' }],
    ['invalid url', { url: 'not-a-url' }],
    ['invalid status code', { statusCode: 700 }],
    ['negative duration', { durationMs: -1 }],
    ['non-finite duration', { durationMs: Number.POSITIVE_INFINITY }],
    ['non-string headers', { request: { headers: { accept: 1 } } }],
    ['unknown top-level field', { unexpected: true }],
  ])('rejects %s', (_label, override) => {
    expect(createRecordingSchema.safeParse(validInput(override as never)).success).toBe(false);
  });
});

describe('listRecordingsQuerySchema', () => {
  it('coerces numeric query strings', () => {
    expect(listRecordingsQuerySchema.parse({ limit: '10', offset: '0' })).toEqual({
      limit: 10,
      offset: 0,
    });
  });

  it('rejects non-numeric limits', () => {
    expect(listRecordingsQuerySchema.safeParse({ limit: 'many' }).success).toBe(false);
  });
});
