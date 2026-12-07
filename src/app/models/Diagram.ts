import mongoose, { Schema } from 'mongoose';

const DiagramSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    // Diagrama entidad-relación (salida de toJson) y diagrama de clases editado
    er: { type: Schema.Types.Mixed, required: true },
    clases: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true, minimize: false },
);

export default mongoose.models.Diagram || mongoose.model('Diagram', DiagramSchema);
