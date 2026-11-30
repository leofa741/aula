import mongoose, { Schema } from 'mongoose';

const OptionSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const DiagQuestionSchema = new Schema(
  {
    subject: { type: String, required: true, index: true },
    topic: { type: String, required: true, trim: true },
    level: { type: Number, enum: [1, 2, 3], required: true },
    type: { type: String, enum: ['choice', 'predict', 'bug'], default: 'choice' },
    prompt: { type: String, required: true, trim: true },
    code: { type: String, default: '' },
    options: { type: [OptionSchema], validate: (v: unknown[]) => v.length >= 2 && v.length <= 5 },
    correctId: { type: String, required: true },
    explanation: { type: String, default: '' },
    active: { type: Boolean, default: true },
    // Cambiá 'User' si tu modelo de usuarios se registra con otro nombre.
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export default mongoose.models.DiagQuestion || mongoose.model('DiagQuestion', DiagQuestionSchema);
