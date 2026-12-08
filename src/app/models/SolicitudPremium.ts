import mongoose, { Schema, Document } from 'mongoose';

export interface ISolicitudPremium extends Document {
  email: string;
  nombre: string;
  modulo: string; // "casos-de-uso" | "diagrama-er"
  estado: 'pendiente' | 'aprobado' | 'rechazado' | 'vencido';
  comprobante?: string; // URL del comprobante
  monto: number;
  fechaSolicitud: Date;
  fechaPago?: Date;
  fechaVencimiento?: Date;
  aprobadoPor?: string;
  whatsappEnviado: boolean;
}

const SolicitudPremiumSchema = new Schema<ISolicitudPremium>(
  {
    email: { type: String, required: true, index: true },
    nombre: { type: String, required: true },
    modulo: { type: String, required: true },
    estado: {
      type: String,
      enum: ['pendiente', 'aprobado', 'rechazado', 'vencido'],
      default: 'pendiente',
      index: true,
    },
    comprobante: { type: String },
    monto: { type: Number, default: 20000 },
    fechaSolicitud: { type: Date, default: Date.now },
    fechaPago: { type: Date },
    fechaVencimiento: { type: Date },
    aprobadoPor: { type: String },
    whatsappEnviado: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.SolicitudPremium ||
  mongoose.model<ISolicitudPremium>('SolicitudPremium', SolicitudPremiumSchema);