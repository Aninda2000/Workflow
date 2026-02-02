import mongoose, { Schema, Document, Model } from 'mongoose';
import type { DAGDefinition } from './types';

export interface IWorkflowVersion extends Document {
  workflowId: mongoose.Types.ObjectId;
  version: number;
  dag: DAGDefinition;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const WorkflowVersionSchema = new Schema<IWorkflowVersion>(
  {
    workflowId: { type: Schema.Types.ObjectId, ref: 'Workflow', required: true, index: true },
    version: { type: Number, required: true },
    dag: { type: Schema.Types.Mixed, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

WorkflowVersionSchema.index({ workflowId: 1, version: 1 }, { unique: true });

export const WorkflowVersion: Model<IWorkflowVersion> =
  mongoose.models.WorkflowVersion ??
  mongoose.model<IWorkflowVersion>('WorkflowVersion', WorkflowVersionSchema);
