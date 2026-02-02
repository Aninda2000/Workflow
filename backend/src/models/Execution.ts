import mongoose, { Schema, Document, Model } from 'mongoose';
import type { ExecutionStatus } from './types';

export interface IExecution extends Document {
  workflowId: mongoose.Types.ObjectId;
  versionId: mongoose.Types.ObjectId;
  version: number;
  status: ExecutionStatus;
  triggeredBy?: string;
  startedAt?: Date;
  finishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ExecutionSchema = new Schema<IExecution>(
  {
    workflowId: { type: Schema.Types.ObjectId, ref: 'Workflow', required: true, index: true },
    versionId: { type: Schema.Types.ObjectId, ref: 'WorkflowVersion', required: true, index: true },
    version: { type: Number, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'PAUSED', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    triggeredBy: { type: String },
    startedAt: { type: Date },
    finishedAt: { type: Date },
  },
  { timestamps: true }
);

ExecutionSchema.index({ workflowId: 1, createdAt: -1 });
ExecutionSchema.index({ status: 1, createdAt: -1 });

export const Execution: Model<IExecution> =
  mongoose.models.Execution ?? mongoose.model<IExecution>('Execution', ExecutionSchema);
