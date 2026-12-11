import mongoose, { Schema } from 'mongoose';

const UseCaseProjectSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    // Proyecto completo (casos de uso, requisitos, clases y secuencias): ver CaseProject
    data: { type: Schema.Types.Mixed, required: true },
    // Contadores para la lista de proyectos, calculados al guardar
    summary: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true, minimize: false },
);

UseCaseProjectSchema.index({ owner: 1, updatedAt: -1 });

export default mongoose.models.UseCaseProject || mongoose.model('UseCaseProject', UseCaseProjectSchema);
