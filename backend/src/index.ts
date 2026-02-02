import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { config } from './config';
import { logger } from './utils/logger';
import { connectMongo } from './db';
import { registerRoutes } from './routes';
import { initSocket } from './socket';
import { createExecutionWorker } from './workers/executionWorker';
import { emitExecutionEvent } from './socket';

const app = express();
const httpServer = createServer(app);

app.use(cors({ origin: config.CORS_ORIGIN, credentials: true }));
app.use(express.json());

app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));
registerRoutes(app);

const emit: (_event: string, _data: unknown) => void = (_event, data) => {
  const payload = data as { executionId?: string };
  if (payload?.executionId) emitExecutionEvent(payload.executionId, _event, data);
};

async function bootstrap() {
  try {
    await connectMongo();
    logger.info('MongoDB connected');

    initSocket(httpServer);
    createExecutionWorker(emit);

    httpServer.listen(config.PORT, '0.0.0.0', () => {
      logger.info(`Backend listening on port ${config.PORT}`);
    });
  } catch (err) {
    logger.error(err, 'Failed to start server');
    process.exit(1);
  }
}

bootstrap();

export { app, httpServer };
