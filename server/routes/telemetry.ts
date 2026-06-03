import { appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';

const TELEMETRY_FILE = join(process.cwd(), 'telemetry.jsonl');

export function registerTelemetryRoutes(fastify: FastifyInstance): void {
  fastify.post('/telemetry', async (request, reply) => {
    const payload =
      typeof request.body === 'object' && request.body !== null
        ? request.body
        : { body: request.body };

    const line = JSON.stringify({
      ...payload,
      receivedAt: new Date().toISOString(),
    }) + '\n';

    await appendFile(TELEMETRY_FILE, line);

    return reply.code(204).send();
  });
}

