import mongoose, { Schema, Document } from 'mongoose';

export interface IActivityEntry {
  type: 'download' | 'view' | 'link_open' | 'submission' | 'message';
  description: string;
  timestamp: Date;
}

export interface IDeliveredFile {
  url: string;
  name: string;
}

export interface ISubmission extends Document {
  moduleId: string;
  courseId: string;
  studentId: mongoose.Types.ObjectId;
  studentName: string;
  studentEmail: string;
  deliveryLink?: string;
  deliveryFiles: IDeliveredFile[]; // ✅ NUEVO: múltiples archivos
  deliveryFile?: string;           // legado: primer archivo (entregas viejas)
  deliveryFileName?: string;       // legado
  status: 'pendiente' | 'aprobado' | 'rechazado';
  feedback?: string;
  submittedAt: Date;
  activityLog: IActivityEntry[];
}

const ActivityEntrySchema = new Schema<IActivityEntry>(
  {
    type: { type: String, enum: ['download', 'view', 'link_open', 'submission', 'message'], required: true },
    description: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const DeliveredFileSchema = new Schema<IDeliveredFile>(
  {
    url: { type: String, required: true },
    name: { type: String, required: true },
  },
  { _id: false }
);

const SubmissionSchema = new Schema<ISubmission>({
  moduleId: { type: String, required: true },
  courseId: { type: String, required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  studentName: { type: String, required: true },
  studentEmail: { type: String, required: true },
  deliveryLink: { type: String },
  deliveryFiles: { type: [DeliveredFileSchema], default: [] },
  deliveryFile: { type: String },
  deliveryFileName: { type: String },
  status: { type: String, enum: ['pendiente', 'aprobado', 'rechazado'], default: 'pendiente' },
  feedback: { type: String, default: '' },
  submittedAt: { type: Date, default: Date.now },
  activityLog: [ActivityEntrySchema],
});

// Reutiliza el modelo si ya estaba cargado (en dev, reiniciá el servidor tras cambiar el schema)
const Submission = mongoose.models.Submission || mongoose.model<ISubmission>('Submission', SubmissionSchema);
export default Submission;
