import mongoose, { Schema } from 'mongoose';

/** Una fila por llamada a la IA: sirve para cobrar según el consumo real y para calibrar precios. */
const NotebookUsageSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    notebook: { type: Schema.Types.ObjectId, ref: 'Notebook', default: null },
    kind: { type: String, enum: ['analysis', 'er', 'ask', 'pdf'], required: true },
    model: { type: String, required: true },
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    cacheReadTokens: { type: Number, default: 0 },
    cacheWriteTokens: { type: Number, default: 0 },
    costUsd: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

NotebookUsageSchema.index({ owner: 1, createdAt: -1 });

export default mongoose.models.NotebookUsage || mongoose.model('NotebookUsage', NotebookUsageSchema);
