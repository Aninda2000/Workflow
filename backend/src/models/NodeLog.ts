import mongoose, { Schema, Document, Model } from 'mongoose';
import type { ExecutionStatus } from './types';

export interface INodeLog extends Document {
  executionId: mongoose.Types.ObjectId;
  nodeId: string;
  status: ExecutionStatus;
  pluginType?: string;
  pluginVersion?: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  errorStack?: string;
  startedAt?: Date;
  finishedAt?: Date;
  durationMs?: number;
  retryCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const NodeLogSchema = new Schema<INodeLog>(
  {
    executionId: { type: Schema.Types.ObjectId, ref: 'Execution', required: true, index: true },
    nodeId: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'PAUSED', 'CANCELLED'],
      default: 'PENDING',
    },
    pluginType: { type: String },
    pluginVersion: { type: String },
    input: { type: Schema.Types.Mixed },
    output: { type: Schema.Types.Mixed },
    error: { type: String },
    errorStack: { type: String },
    startedAt: { type: Date },
    finishedAt: { type: Date },
    durationMs: { type: Number },
    retryCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

NodeLogSchema.index({ executionId: 1, nodeId: 1 }, { unique: true });
NodeLogSchema.index({ executionId: 1, createdAt: 1 });

export const NodeLog: Model<INodeLog> =
  mongoose.models.NodeLog ?? mongoose.model<INodeLog>('NodeLog', NodeLogSchema);
