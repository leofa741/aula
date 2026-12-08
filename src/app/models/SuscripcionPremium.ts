import mongoose, { Schema, Document } from 'mongoose';

export interface ISuscripcionPremium extends Document {
  email: string;
  modulos: string[]; // ["casos-de-uso", "diagrama-er"]
  fechaInicio: Date;
  fechaVencimiento: Date;
  activa: boolean;
}

const SuscripcionPremiumSchema = new Schema<ISuscripcionPremium>(
  {
    email: { type: String, required: true, unique: true, index: true },
    modulos: [{ type: String }],
    fechaInicio: { type: Date, default: Date.now },
    fechaVencimiento: { type: Date, required: true },
    activa: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.SuscripcionPremium ||
  mongoose.model<ISuscripcionPremium>('SuscripcionPremium', SuscripcionPremiumSchema);