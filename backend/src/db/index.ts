import mongoose from 'mongoose';
import { config } from '../config';
import { logger } from '../utils/logger';

export async function connectMongo(): Promise<void> {
  await mongoose.connect(config.MONGODB_URI);
  mongoose.connection.on('error', (err) => logger.error(err, 'MongoDB connection error'));
}

export { mongoose };
