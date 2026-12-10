import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { JsonlRecordingStorage } from '../src/storage/jsonl.js';
import { validInput } from './fixtures.js';

let app: FastifyInstance;
let directory: string;
let storage: JsonlRecordingStorage;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'apiharbor-api-'));
  storage = new JsonlRecordingStorage(path.join(directory, 'recordings.jsonl'));
  app = await buildApp({ storage });
});

afterEach(async () => {
  if (app) await app.close();
  await rm(directory, { recursive: true, force: true });
});

async function createRecording(overrides = {}) {
  return app.inject({
    method: 'POST',
    url: '/api/recordings',
    payload: { ...validInput(), ...overrides },
  });
}

describe('health', () => {
  it('reports a healthy service', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: 'ok', service: 'apiharbor' });
  });
});

describe('recording creation', () => {
  it('creates and persists a recording', async () => {
    const response = await createRecording();
    expect(response.statusCode).toBe(201);

    const body = response.json();
    expect(body).toMatchObject({
      workflowId: 'checkout-flow',
      method: 'POST',
      url: 'https://api.example.test/v1/orders',
      statusCode: 201,
      durationMs: 142,
    });
    expect(body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);

    const stored = await storage.getById(body.id);
    expect(stored).toMatchObject({ id: body.id, workflowId: 'checkout-flow' });
  });

  it('applies defaults for omitted request and response details', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/recordings',
      payload: {
        workflowId: 'flow',
        method: 'GET',
        url: 'https://api.example.test/health',
        statusCode: 200,
        durationMs: 12,
      },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      request: { headers: {} },
      response: { headers: {} },
    });
  });

  it('rejects invalid payloads with structured errors', async () => {
    const response = await createRecording({ method: 'TRACE', statusCode: 999 });
    expect(response.statusCode).toBe(400);

    const body = response.json();
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'method' }),
        expect.objectContaining({ path: 'statusCode' }),
      ]),
    );
    expect(await storage.count()).toBe(0);
  });

  it('rejects malformed JSON', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/recordings',
      headers: { 'content-type': 'application/json' },
      payload: '{broken',
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('BAD_REQUEST');
  });
});

describe('listing and retrieval', () => {
  it('lists recordings with a total', async () => {
    await createRecording({ workflowId: 'flow-a' });
    await createRecording({ workflowId: 'flow-b' });

    const response = await app.inject({ method: 'GET', url: '/api/recordings' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.total).toBe(2);
    expect(body.recordings).toHaveLength(2);
    expect(body.recordings[0].timestamp >= body.recordings[1].timestamp).toBe(true);
  });

  it('filters by workflow id', async () => {
    await createRecording({ workflowId: 'flow-a' });
    await createRecording({ workflowId: 'flow-b' });

    const response = await app.inject({
      method: 'GET',
      url: '/api/recordings?workflowId=flow-b',
    });
    expect(response.json().total).toBe(1);
    expect(response.json().recordings[0].workflowId).toBe('flow-b');
  });

  it('rejects invalid query parameters', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/recordings?limit=abc' });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('retrieves a recording by id', async () => {
    const created = (await createRecording()).json();
    const response = await app.inject({ method: 'GET', url: `/api/recordings/${created.id}` });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ id: created.id });
  });

  it('returns 404 for an unknown id and unknown route', async () => {
    const missing = await app.inject({ method: 'GET', url: '/api/recordings/does-not-exist' });
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe('NOT_FOUND');

    const route = await app.inject({ method: 'GET', url: '/unknown' });
    expect(route.statusCode).toBe(404);
    expect(route.json().error.code).toBe('NOT_FOUND');
  });
});

describe('stats', () => {
  it('aggregates recorded interactions', async () => {
    await createRecording({ statusCode: 200, durationMs: 100, workflowId: 'flow-a' });
    await createRecording({ statusCode: 500, durationMs: 300, workflowId: 'flow-b' });

    const response = await app.inject({ method: 'GET', url: '/api/stats' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      totalRecordings: 2,
      workflowCount: 2,
      averageDurationMs: 200,
      successRate: 0.5,
      statusCounts: { '200': 1, '500': 1 },
      methodCounts: { POST: 2 },
    });
  });

  it('returns zeroed stats when empty', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/stats' });
    expect(response.json()).toMatchObject({
      totalRecordings: 0,
      workflowCount: 0,
      averageDurationMs: 0,
      successRate: 0,
      lastRecordingAt: null,
    });
  });
});
