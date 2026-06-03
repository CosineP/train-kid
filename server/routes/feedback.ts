import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance, FastifyRequest } from 'fastify';

const FEEDBACK_DIR = join(process.cwd(), 'feedback');

export function registerFeedbackRoutes(fastify: FastifyInstance): void {
  fastify.post('/feedback', async (request, reply) => {
    const body = request.body as any;

    if (!body.feedback?.trim()) {
      return reply.code(400).send({ error: 'feedback is required' });
    }

    const payload = {
      ...body,
      receivedAt: new Date().toISOString(),
    };
    const text = JSON.stringify(payload) + "\n";
    if (text.length > 1e4) { // 10 KB
      return reply.code(400).send({ error: 'feedback is too long' });
    }

    await mkdir(FEEDBACK_DIR, { recursive: true });
    const filename = `${Date.now().toLocaleString("en-US")}.json`;
    await writeFile(join(FEEDBACK_DIR, filename), text);

    return reply.code(201).send({ ok: true, file: filename });
  });
}
