import mongoose from 'mongoose';

const karmakandaCommentSchema = new mongoose.Schema(
  {
    articleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KarmakandaArticle',
      required: true,
    },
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

karmakandaCommentSchema.index({ articleId: 1, createdAt: -1 });
karmakandaCommentSchema.index({ visitorId: 1, createdAt: -1 });

export const KarmakandaCommentModel =
  mongoose.models.KarmakandaComment ||
  mongoose.model('KarmakandaComment', karmakandaCommentSchema);
