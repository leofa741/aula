import mongoose, { Schema, Document } from 'mongoose';

export interface IModuleTracker extends Document {
  userId: mongoose.Types.ObjectId;
  userEmail: string;
  moduleName: string;
  modulePath: string;
  visitedAt: Date;
}

const ModuleTrackerSchema = new Schema<IModuleTracker>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userEmail: { type: String, required: true, lowercase: true, trim: true },
    moduleName: { type: String, required: true, trim: true },
    modulePath: { type: String, required: true, trim: true },
    visitedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Índice para buscar rápido por usuario o por fecha
ModuleTrackerSchema.index({ userEmail: 1, visitedAt: -1 });
ModuleTrackerSchema.index({ visitedAt: -1 });

const ModuleTracker = mongoose.models.ModuleTracker || mongoose.model<IModuleTracker>('ModuleTracker', ModuleTrackerSchema);
export default ModuleTracker;