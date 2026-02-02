import IORedis from 'ioredis';
import { config } from '../config';
import { logger } from '../utils/logger';

let connection: IORedis | null = null;

export function getRedisConnection(): IORedis {
  if (!connection) {
    connection = new IORedis(config.REDIS_URL, {
      maxRetriesPerRequest: null,
    });
    connection.on('error', (err) => logger.error(err, 'Redis connection error'));
  }
  return connection;
}

export async function closeRedis(): Promise<void> {
  if (connection) {
    await connection.quit();
    connection = null;
  }
}
