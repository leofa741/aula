import mongoose, { Schema } from 'mongoose';

const AnswerSchema = new Schema(
  {
    question: { type: Schema.Types.ObjectId, ref: 'DiagQuestion', required: true },
    topic: { type: String, required: true },
    level: { type: Number, required: true },
    chosen: { type: String, required: true },
    correct: { type: Boolean, required: true },
    answeredAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const TopicResultSchema = new Schema(
  {
    topic: String,
    total: Number,
    correct: Number,
    score: Number,
    status: { type: String, enum: ['dominado', 'en_camino', 'reforzar'] },
  },
  { _id: false },
);

const DiagAttemptSchema = new Schema(
  {
    // Cambiá 'User' si tu modelo de usuarios se registra con otro nombre.
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, required: true, index: true },
    status: { type: String, enum: ['en_curso', 'finalizado'], default: 'en_curso' },
    startLevel: { type: Number, default: 1 },
    currentLevel: { type: Number, default: 1 },
    maxQuestions: { type: Number, required: true },
    // Pregunta que el alumno tiene abierta ahora: así, si recarga, no se le cambia.
    pending: { type: Schema.Types.ObjectId, ref: 'DiagQuestion', default: null },
    answers: { type: [AnswerSchema], default: [] },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date },
    result: {
      percent: Number,
      nivel: String,
      topics: [TopicResultSchema],
      recommended: [String],
    },
  },
  { timestamps: true },
);

DiagAttemptSchema.index({ student: 1, subject: 1, status: 1 });

export default mongoose.models.DiagAttempt || mongoose.model('DiagAttempt', DiagAttemptSchema);
