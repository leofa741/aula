import mongoose, { Schema } from 'mongoose';

const NotebookSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    // Fuentes: [{ id, name, kind, text, chars }]
    sources: { type: Schema.Types.Mixed, default: [] },
    // Opciones de generación (cantidad de actores/casos de uso, nivel de detalle…)
    settings: { type: Schema.Types.Mixed, default: {} },
    // Último análisis devuelto por la IA (para la etapa del modelo de datos)
    analysis: { type: Schema.Types.Mixed, default: null },
    // Proyectos de casos de uso generados desde este cuaderno
    projectIds: { type: [Schema.Types.ObjectId], ref: 'UseCaseProject', default: [] },
    // Marcas de tiempo de generaciones recientes (límite de uso)
    runs: { type: [Date], default: [] },
  },
  { timestamps: true, minimize: false },
);

NotebookSchema.index({ owner: 1, updatedAt: -1 });

export default mongoose.models.Notebook || mongoose.model('Notebook', NotebookSchema);
