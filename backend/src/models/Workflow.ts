import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWorkflow extends Document {
  name: string;
  description?: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

const WorkflowSchema = new Schema<IWorkflow>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    ownerId: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

WorkflowSchema.index({ ownerId: 1, name: 1 }, { unique: true });

export const Workflow: Model<IWorkflow> =
  mongoose.models.Workflow ?? mongoose.model<IWorkflow>('Workflow', WorkflowSchema);
