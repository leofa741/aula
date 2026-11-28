import mongoose, { Schema, Document } from 'mongoose';

export interface IReply {
  _id?: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  userName: string;
  userRole: string;
  content: string;
  createdAt: Date;
}

export interface IForumPost extends Document {
  title: string;
  content: string;
  courseId?: mongoose.Types.ObjectId;
  courseTitle?: string;
  authorId: mongoose.Types.ObjectId;
  authorName: string;
  authorEmail: string;
  tags: string[];
  replies: IReply[];
  upvotes: mongoose.Types.ObjectId[];
  downvotes: mongoose.Types.ObjectId[];
  isResolved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ReplySchema = new Schema<IReply>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, required: true },
  userRole: { type: String, default: 'alumno' },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
}, { _id: true });

const ForumPostSchema = new Schema<IForumPost>(
  {
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course' },
    courseTitle: { type: String, default: '' },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    authorEmail: { type: String, required: true },
    tags: [{ type: String }],
    replies: [ReplySchema],
    upvotes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    downvotes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    isResolved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ForumPostSchema.index({ courseId: 1, createdAt: -1 });
ForumPostSchema.index({ authorId: 1, createdAt: -1 });

const ForumPost = mongoose.models.ForumPost || mongoose.model<IForumPost>('ForumPost', ForumPostSchema);
export default ForumPost;