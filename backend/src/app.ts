import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { AppError, NotFoundError, ValidationError } from './errors.js';
import type { Recording } from './models/recording.js';
import {
  createRecordingSchema,
  listRecordingsQuerySchema,
  recordingIdParamsSchema,
} from './schemas/recording.js';
import { computeStats } from './stats.js';
import type { RecordingStorage } from './storage/storage.js';

export interface BuildAppOptions {
  storage: RecordingStorage;
}

function describeIssues(error: ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.join('.') || '(root)',
    message: issue.message,
  }));
}

export async function buildApp({ storage }: BuildAppOptions): Promise<FastifyInstance> {
  await storage.init();

  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? 'info',
      base: { service: 'apiharbor' },
    },
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      reply.code(400).send({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: describeIssues(error) },
      });
      return;
    }

    if (error instanceof AppError) {
      reply.code(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      });
      return;
    }

    const possibleClientError = error as { statusCode?: number; message?: string };
    if (
      typeof possibleClientError.statusCode === 'number' &&
      possibleClientError.statusCode >= 400 &&
      possibleClientError.statusCode < 500
    ) {
      reply.code(possibleClientError.statusCode).send({
        error: { code: 'BAD_REQUEST', message: possibleClientError.message ?? 'Bad request' },
      });
      return;
    }

    request.log.error(error);
    reply.code(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
  });

  app.get('/health', async () => ({
    status: 'ok',
    service: 'apiharbor',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }));

  app.post('/api/recordings', async (request, reply) => {
    const parsed = createRecordingSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid recording payload', describeIssues(parsed.error));
    }

    const input = parsed.data;
    const recording: Recording = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      workflowId: input.workflowId,
      method: input.method,
      url: input.url,
      request: input.request,
      response: input.response,
      statusCode: input.statusCode,
      durationMs: input.durationMs,
    };

    await storage.add(recording);
    reply.code(201).send(recording);
  });

  app.get('/api/recordings', async (request) => {
    const parsed = listRecordingsQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new ValidationError('Invalid query parameters', describeIssues(parsed.error));
    }

    const { workflowId, limit, offset } = parsed.data;
    const [recordings, total] = await Promise.all([
      storage.list({ workflowId, limit, offset }),
      workflowId ? storage.list({ workflowId }).then((items) => items.length) : storage.count(),
    ]);

    return { recordings, total };
  });

  app.get('/api/recordings/:id', async (request) => {
    const parsed = recordingIdParamsSchema.safeParse(request.params);
    if (!parsed.success) {
      throw new ValidationError('Invalid recording id', describeIssues(parsed.error));
    }

    const recording = await storage.getById(parsed.data.id);
    if (!recording) throw new NotFoundError();

    return recording;
  });

  app.get('/api/stats', async () => computeStats(await storage.list()));

  return app;
}
