import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { config } from './config';
import { logger } from './utils/logger';

let io: Server | null = null;

export function initSocket(httpServer: HttpServer): Server {
  if (io) return io;
  io = new Server(httpServer, {
    cors: { origin: config.CORS_ORIGIN, credentials: true },
    path: '/socket.io',
  });
  io.on('connection', (socket) => {
    logger.info({ socketId: socket.id }, 'Socket connected');
    socket.on('subscribe:execution', (executionId: string) => {
      socket.join(`execution:${executionId}`);
    });
    socket.on('disconnect', () => {
      logger.info({ socketId: socket.id }, 'Socket disconnected');
    });
  });
  return io;
}

export function getIo(): Server | null {
  return io;
}

export function emitExecutionEvent(executionId: string, event: string, data: unknown): void {
  io?.to(`execution:${executionId}`).emit(event, data);
}
