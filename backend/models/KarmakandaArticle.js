import mongoose from 'mongoose';

const karmakandaArticleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    excerpt: { type: String, required: true, trim: true, maxlength: 300 },
    content: { type: String, required: true, trim: true, maxlength: 20000 },
    ritualSection: { type: String, required: true, enum: ['knowledge', 'materials'], index: true },
    ritualCategory: {
      type: String,
      required: true,
      enum: [
        'puja-vidhi',
        'stotra-mantra',
        'vrat-katha',
        'sanskar',
        'nitya-puja',
        'jeevan-sanskar',
        'ghar-shubharambh',
        'shanti-aradhana',
        'pitri-karya-daan',
        'vrat-parva',
      ],
      index: true,
    },
    coverImage: { type: String, required: true, trim: true, maxlength: 2000 },
    isPublished: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

karmakandaArticleSchema.index({ isPublished: 1, ritualSection: 1, ritualCategory: 1, publishedAt: -1 });

export const KarmakandaArticleModel =
  mongoose.models.KarmakandaArticle ||
  mongoose.model('KarmakandaArticle', karmakandaArticleSchema);
