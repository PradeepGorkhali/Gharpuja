import mongoose from 'mongoose';

const karmakandaInteractionSchema = new mongoose.Schema(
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
    liked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

karmakandaInteractionSchema.index({ articleId: 1, visitorId: 1 }, { unique: true });

export const KarmakandaInteractionModel =
  mongoose.models.KarmakandaInteraction ||
  mongoose.model('KarmakandaInteraction', karmakandaInteractionSchema);
