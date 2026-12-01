import mongoose from 'mongoose';

const blogCommentSchema = new mongoose.Schema(
  {
    postId: { type: mongoose.Schema.Types.ObjectId, ref: 'BlogPost', required: true },
    visitorId: {
      type: String,
      required: true,
      match: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    },
    authorName: { type: String, required: true, trim: true, maxlength: 50 },
    content: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

blogCommentSchema.index({ postId: 1, createdAt: -1 });
blogCommentSchema.index({ visitorId: 1, createdAt: -1 });

export const BlogCommentModel =
  mongoose.models.BlogComment || mongoose.model('BlogComment', blogCommentSchema);
