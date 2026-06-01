import Fastify from 'fastify';
import { registerFeedbackRoutes } from './routes/feedback.js';

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST ?? '0.0.0.0';

const fastify = Fastify({ logger: true });

fastify.addContentTypeParser('text/plain', { parseAs: 'string' }, (_req, body, done) => {
  done(null, body);
});

registerFeedbackRoutes(fastify);

await fastify.listen({ port, host });
