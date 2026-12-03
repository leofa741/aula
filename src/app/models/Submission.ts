import mongoose, { Schema, Document } from 'mongoose';

export interface IActivityEntry {
  type: 'download' | 'view' | 'link_open' | 'submission' | 'message';
  description: string;
  timestamp: Date;
}

export interface ISubmission extends Document {
  moduleId: string;
  courseId: string;
  studentId: mongoose.Types.ObjectId;
  studentName: string;
  studentEmail: string;
  deliveryLink?: string;
  deliveryFile?: string; // ✅ URL del PDF subido
  deliveryFileName?: string; // ✅ Nombre original del archivo
  status: 'pendiente' | 'aprobado' | 'rechazado';
  feedback?: string;
  submittedAt: Date;
  activityLog: IActivityEntry[]; // ✅ Tracker de actividad
}

const ActivityEntrySchema = new Schema<IActivityEntry>({
  type: { type: String, enum: ['download', 'view', 'link_open', 'submission', 'message'], required: true },
  description: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
}, { _id: false });

const SubmissionSchema = new Schema<ISubmission>({
  moduleId: { type: String, required: true },
  courseId: { type: String, required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  studentName: { type: String, required: true },
  studentEmail: { type: String, required: true },
  deliveryLink: { type: String },
  deliveryFile: { type: String }, // ✅ URL del PDF
  deliveryFileName: { type: String }, // ✅ Nombre original
  status: { type: String, enum: ['pendiente', 'aprobado', 'rechazado'], default: 'pendiente' },
  feedback: { type: String, default: '' },
  submittedAt: { type: Date, default: Date.now },
  activityLog: [ActivityEntrySchema] // ✅ Tracker
});

const Submission = mongoose.models.Submission || mongoose.model<ISubmission>('Submission', SubmissionSchema);
export default Submission;