import express from 'express';
import mongoose from 'mongoose';
import { KarmakandaCommentModel } from '../models/KarmakandaComment.js';
import { KarmakandaArticleModel } from '../models/KarmakandaArticle.js';
import { KarmakandaInteractionModel } from '../models/KarmakandaInteraction.js';
import {
  RITUAL_CATEGORIES,
  isValidKarmakandaVisitorId,
  validateKarmakandaCommentInput,
  validateKarmakandaLikeInput,
} from '../utils/karmakanda.js';

const router = express.Router();
const COMMENT_LIMIT_PER_WINDOW = 5;
const COMMENT_WINDOW_MS = 10 * 60 * 1000;

async function findPublishedArticle(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid karmakanda article identifier.' });
    return null;
  }

  const article = await KarmakandaArticleModel.findOne({ _id: id, isPublished: true })
    .select('_id title')
    .lean();
  if (!article) {
    res.status(404).json({ error: 'Published karmakanda article not found.' });
    return null;
  }
  return article;
}

async function getInteractionSummary(articleId, visitorId) {
  const [summary, visitorInteraction] = await Promise.all([
    KarmakandaInteractionModel.aggregate([
      { $match: { articleId } },
      {
        $group: {
          _id: null,
          likesCount: { $sum: { $cond: ['$liked', 1, 0] } },
        },
      },
    ]),
    KarmakandaInteractionModel.findOne({ articleId, visitorId })
      .select('liked')
      .lean(),
  ]);
  return {
    likesCount: summary[0]?.likesCount || 0,
    likedByVisitor: Boolean(visitorInteraction?.liked),
  };
}

async function saveLike(articleId, visitorId, liked) {
  const filter = { articleId, visitorId };
  try {
    await KarmakandaInteractionModel.updateOne(
      filter,
      { $set: { liked } },
      { upsert: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
    await KarmakandaInteractionModel.updateOne(filter, { $set: { liked } });
  }
  return {
    summary: await getInteractionSummary(articleId, visitorId),
  };
}

router.get('/', async (req, res, next) => {
  try {
    const { section, category, visitorId } = req.query;
    if (
      (section !== undefined &&
        (typeof section !== 'string' || !RITUAL_CATEGORIES[section])) ||
      (category !== undefined &&
        (typeof category !== 'string' ||
          (section && !RITUAL_CATEGORIES[section]?.has(category)) ||
          (!section &&
            !Object.values(RITUAL_CATEGORIES).some((categories) => categories.has(category)))))
    ) {
      res.status(400).json({ error: 'Invalid karmakanda category.' });
      return;
    }
    if (visitorId !== undefined && !isValidKarmakandaVisitorId(visitorId)) {
      res.status(400).json({ error: 'Invalid visitor ID.' });
      return;
    }

    const filter = { isPublished: true };
    if (section) filter.ritualSection = section;
    if (category) filter.ritualCategory = category;
    const articles = await KarmakandaArticleModel.find(filter)
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(100)
      .lean();
    if (articles.length === 0) {
      res.json({ articles: [] });
      return;
    }

    const articleIds = articles.map((article) => article._id);
    const [interactionStats, commentStats, visitorInteractions] = await Promise.all([
      KarmakandaInteractionModel.aggregate([
        { $match: { articleId: { $in: articleIds } } },
        {
          $group: {
            _id: '$articleId',
            likesCount: { $sum: { $cond: ['$liked', 1, 0] } },
          },
        },
      ]),
      KarmakandaCommentModel.aggregate([
        { $match: { articleId: { $in: articleIds } } },
        { $group: { _id: '$articleId', commentsCount: { $sum: 1 } } },
      ]),
      visitorId
        ? KarmakandaInteractionModel.find({ articleId: { $in: articleIds }, visitorId })
            .select('articleId liked')
            .lean()
        : [],
    ]);

    const interactionsByArticle = new Map(
      interactionStats.map((stats) => [String(stats._id), stats])
    );
    const commentsByArticle = new Map(
      commentStats.map((stats) => [String(stats._id), stats.commentsCount])
    );
    const visitorByArticle = new Map(
      visitorInteractions.map((interaction) => [String(interaction.articleId), interaction])
    );
    res.json({
      articles: articles.map((article) => {
        const articleId = String(article._id);
        const interaction = interactionsByArticle.get(articleId);
        const visitorInteraction = visitorByArticle.get(articleId);
        return {
          ...article,
          likesCount: interaction?.likesCount || 0,
          commentsCount: commentsByArticle.get(articleId) || 0,
          likedByVisitor: Boolean(visitorInteraction?.liked),
        };
      }),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id/comments', async (req, res, next) => {
  try {
    const article = await findPublishedArticle(req.params.id, res);
    if (!article) return;

    const comments = await KarmakandaCommentModel.find({ articleId: article._id })
      .select('authorName content createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ comments });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/comments', async (req, res, next) => {
  try {
    const validation = validateKarmakandaCommentInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const article = await findPublishedArticle(req.params.id, res);
    if (!article) return;

    const recentCommentCount = await KarmakandaCommentModel.countDocuments({
      visitorId: validation.value.visitorId,
      createdAt: { $gte: new Date(Date.now() - COMMENT_WINDOW_MS) },
    });
    if (recentCommentCount >= COMMENT_LIMIT_PER_WINDOW) {
      res.status(429).json({ error: 'Too many comments. Please try again later.' });
      return;
    }

    const comment = await KarmakandaCommentModel.create({
      articleId: article._id,
      ...validation.value,
    });
    res.status(201).json({
      comment: {
        _id: comment._id,
        authorName: comment.authorName,
        content: comment.content,
        createdAt: comment.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.put('/:id/like', async (req, res, next) => {
  try {
    const validation = validateKarmakandaLikeInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const article = await findPublishedArticle(req.params.id, res);
    if (!article) return;

    const result = await saveLike(
      article._id,
      validation.value.visitorId,
      validation.value.liked
    );
    res.json({ interaction: result.summary });
  } catch (error) {
    next(error);
  }
});

export default router;
