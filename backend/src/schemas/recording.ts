import { z } from 'zod';
import { HTTP_METHODS } from '../models/recording.js';

const headersSchema = z.record(z.string(), z.string());

const requestSchema = z
  .object({
    headers: headersSchema.default({}),
    query: z.record(z.string(), z.string()).optional(),
    body: z.string().nullable().optional(),
  })
  .strict()
  .default({});

const responseSchema = z
  .object({
    headers: headersSchema.default({}),
    body: z.string().nullable().optional(),
  })
  .strict()
  .default({});

/** The client supplies the interaction; the server assigns id and timestamp. */
export const createRecordingSchema = z
  .object({
    workflowId: z.string().trim().min(1).max(200),
    method: z.enum(HTTP_METHODS),
    url: z.string().url().max(2048),
    request: requestSchema,
    response: responseSchema,
    statusCode: z.number().int().min(100).max(599),
    durationMs: z.number().finite().nonnegative(),
  })
  .strict();

export type CreateRecordingInput = z.infer<typeof createRecordingSchema>;

export const listRecordingsQuerySchema = z
  .object({
    workflowId: z.string().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(500).optional(),
    offset: z.coerce.number().int().min(0).optional(),
  })
  .strict();

export const recordingIdParamsSchema = z.object({
  id: z.string().min(1),
});
