import mongoose from 'mongoose';

const blogInteractionSchema = new mongoose.Schema(
  {
    postId: { type: mongoose.Schema.Types.ObjectId, ref: 'BlogPost', required: true },
    visitorId: {
      type: String,
      required: true,
      match: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    },
    liked: { type: Boolean, default: false },
    rating: { type: Number, min: 1, max: 5, default: null },
  },
  { timestamps: true }
);

blogInteractionSchema.index({ postId: 1, visitorId: 1 }, { unique: true });

export const BlogInteractionModel =
  mongoose.models.BlogInteraction ||
  mongoose.model('BlogInteraction', blogInteractionSchema);
