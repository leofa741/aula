import mongoose, { Schema, Document } from 'mongoose';

export interface IModule {
  title: string;
  description: string;
  content: string;
  links: string[];
  pdfs: string[];
  pdfNames: string[];
  type: 'texto' | 'video' | 'enlace' | 'pdf';
  order: number;
  assignmentType?: 'todos' | 'especificos' | 'grupo';
  assignedStudentIds?: mongoose.Types.ObjectId[];
  customGroupName?: string;
  unlockedFor?: string[]; // IDs de alumnos con acceso manual
}

export interface ITheoryFile {
  name: string;
  url: string;
  uploadedAt?: Date;
}

export interface ICourse extends Document {
  title: string;
  slug: string;
  description: string;
  image: string;
  professor: mongoose.Types.ObjectId;
  students: mongoose.Types.ObjectId[];
  modules: IModule[];
  theory: ITheoryFile[]; // ✅ NUEVO: PDFs de teoría, separados de los módulos
  status: 'activo' | 'borrador' | 'finalizado';
  createdAt: Date;
  updatedAt: Date;
}

const ModuleSchema = new Schema<IModule>(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    content: { type: String, default: '' },
    links: [{ type: String }],
    pdfs: [{ type: String }],
    pdfNames: [{ type: String }], // ✅ NUEVO: nombres originales de los PDFs
    type: { type: String, enum: ['texto', 'video', 'enlace', 'pdf'], default: 'texto' },
    order: { type: Number, required: true },
    assignmentType: { type: String, enum: ['todos', 'especificos', 'grupo'], default: 'todos' },
    assignedStudentIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    customGroupName: { type: String, default: '' },
    unlockedFor: [{ type: String }],
  },
  { _id: false }
);

// Este sí tiene _id (necesario para poder borrar un PDF puntual)
const TheorySchema = new Schema<ITheoryFile>({
  name: { type: String, required: true },
  url: { type: String, required: true },
  uploadedAt: { type: Date, default: Date.now },
});

const CourseSchema = new Schema<ICourse>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true },
    image: {
      type: String,
      default:
        'https://images.unsplash.com/photo-1501504905252-473c47e087f8?auto=format&fit=crop&w=800&q=80',
    },
    professor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    students: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    modules: [ModuleSchema],
    theory: { type: [TheorySchema], default: [] }, // ✅ NUEVO
    status: { type: String, enum: ['activo', 'borrador', 'finalizado'], default: 'borrador' },
  },
  { timestamps: true }
);

CourseSchema.pre('save', function (next) {
  if (this.isModified('title') && !this.isModified('slug')) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
  }
  next();
});

const Course = mongoose.models.Course || mongoose.model<ICourse>('Course', CourseSchema);
export default Course;
