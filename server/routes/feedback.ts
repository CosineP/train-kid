import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance, FastifyRequest } from 'fastify';

const FEEDBACK_DIR = join(process.cwd(), 'feedback');

interface FeedbackJsonBody {
  feedback?: string;
  version?: string;
}

export function registerFeedbackRoutes(fastify: FastifyInstance): void {
  fastify.post('/feedback', async (request, reply) => {
    const { feedback, version } = parseBody(request);

    if (!feedback.trim()) {
      return reply.code(400).send({ error: 'feedback is required' });
    }

    await mkdir(FEEDBACK_DIR, { recursive: true });

    const filename = `${Date.now()}.json`;
    const payload = {
      feedback: feedback.trim(),
      version: version ?? 'unknown',
      receivedAt: new Date().toISOString(),
    };

    await writeFile(join(FEEDBACK_DIR, filename), JSON.stringify(payload, null, 2) + '\n');

    return reply.code(201).send({ ok: true, file: filename });
  });
}

function parseBody(request: FastifyRequest): { feedback: string; version?: string } {
  const contentType = request.headers['content-type'] ?? '';

  if (contentType.includes('application/json')) {
    const body = request.body as FeedbackJsonBody;
    return {
      feedback: typeof body?.feedback === 'string' ? body.feedback : '',
      version: typeof body?.version === 'string' ? body.version : undefined,
    };
  }

  const feedback =
    typeof request.body === 'string'
      ? request.body
      : request.body != null
        ? String(request.body)
        : '';

  const query = request.query as { version?: string };
  const versionHeader = request.headers['x-app-version'];
  const version =
    (typeof versionHeader === 'string' ? versionHeader : undefined) ??
    (typeof query.version === 'string' ? query.version : undefined);

  return { feedback, version };
}
