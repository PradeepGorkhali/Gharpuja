import express from 'express';
import mongoose from 'mongoose';
import { BlogCommentModel } from '../models/BlogComment.js';
import { BlogInteractionModel } from '../models/BlogInteraction.js';
import { BlogPostModel } from '../models/BlogPost.js';
import {
  isValidBlogVisitorId,
  validateBlogCommentInput,
  validateBlogLikeInput,
  validateBlogRatingInput,
} from '../utils/blogPosts.js';
import { createNotificationRecord } from '../utils/serialize.js';

const router = express.Router();
const BLOG_AUDIENCES = new Set(['pandits', 'users']);
const COMMENT_LIMIT_PER_WINDOW = 5;
const COMMENT_WINDOW_MS = 10 * 60 * 1000;

async function findPublishedPost(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid blog post identifier.' });
    return null;
  }

  const post = await BlogPostModel.findOne({ _id: id, isPublished: true })
    .select('_id title')
    .lean();
  if (!post) {
    res.status(404).json({ error: 'Published blog post not found.' });
    return null;
  }
  return post;
}

async function getInteractionSummary(postId, visitorId) {
  const [summary, visitorInteraction] = await Promise.all([
    BlogInteractionModel.aggregate([
      { $match: { postId } },
      {
        $group: {
          _id: null,
          likesCount: { $sum: { $cond: ['$liked', 1, 0] } },
          ratingAverage: { $avg: '$rating' },
          ratingCount: { $sum: { $cond: [{ $ne: ['$rating', null] }, 1, 0] } },
        },
      },
    ]),
    BlogInteractionModel.findOne({ postId, visitorId }).select('liked rating').lean(),
  ]);
  const values = summary[0];
  return {
    likesCount: values?.likesCount || 0,
    ratingAverage: values?.ratingAverage || 0,
    ratingCount: values?.ratingCount || 0,
    likedByVisitor: Boolean(visitorInteraction?.liked),
    visitorRating: visitorInteraction?.rating || null,
  };
}

async function saveInteraction(postId, visitorId, update) {
  const filter = { postId, visitorId };
  let writeResult;
  try {
    writeResult = await BlogInteractionModel.updateOne(filter, { $set: update }, {
      upsert: true,
      setDefaultsOnInsert: true,
    });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    writeResult = await BlogInteractionModel.updateOne(filter, { $set: update });
  }
  return {
    changed: Boolean(writeResult.modifiedCount || writeResult.upsertedCount),
    summary: await getInteractionSummary(postId, visitorId),
  };
}

router.get('/', async (req, res, next) => {
  try {
    const audience = req.query.audience;
    if (audience !== undefined && (typeof audience !== 'string' || !BLOG_AUDIENCES.has(audience))) {
      res.status(400).json({ error: 'Invalid blog category.' });
      return;
    }

    const filter = { isPublished: true };
    if (audience) filter.audience = audience;
    const visitorId = req.query.visitorId;
    if (visitorId !== undefined && !isValidBlogVisitorId(visitorId)) {
      res.status(400).json({ error: 'Invalid visitor ID.' });
      return;
    }

    const posts = await BlogPostModel.find(filter)
      .select('title excerpt content audience publishedAt createdAt')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(100)
      .lean();
    if (posts.length === 0) {
      res.json({ posts: [] });
      return;
    }

    const postIds = posts.map((post) => post._id);
    const [interactionStats, commentStats, visitorInteractions] = await Promise.all([
      BlogInteractionModel.aggregate([
        { $match: { postId: { $in: postIds } } },
        {
          $group: {
            _id: '$postId',
            likesCount: { $sum: { $cond: ['$liked', 1, 0] } },
            ratingAverage: { $avg: '$rating' },
            ratingCount: { $sum: { $cond: [{ $ne: ['$rating', null] }, 1, 0] } },
          },
        },
      ]),
      BlogCommentModel.aggregate([
        { $match: { postId: { $in: postIds } } },
        { $group: { _id: '$postId', commentsCount: { $sum: 1 } } },
      ]),
      visitorId
        ? BlogInteractionModel.find({ postId: { $in: postIds }, visitorId })
            .select('postId liked rating')
            .lean()
        : [],
    ]);

    const interactionsByPost = new Map(
      interactionStats.map((stats) => [String(stats._id), stats])
    );
    const commentsByPost = new Map(
      commentStats.map((stats) => [String(stats._id), stats.commentsCount])
    );
    const visitorByPost = new Map(
      visitorInteractions.map((interaction) => [String(interaction.postId), interaction])
    );
    res.json({
      posts: posts.map((post) => {
        const postId = String(post._id);
        const stats = interactionsByPost.get(postId);
        const visitorInteraction = visitorByPost.get(postId);
        return {
          ...post,
          likesCount: stats?.likesCount || 0,
          ratingAverage: stats?.ratingAverage || 0,
          ratingCount: stats?.ratingCount || 0,
          commentsCount: commentsByPost.get(postId) || 0,
          likedByVisitor: Boolean(visitorInteraction?.liked),
          visitorRating: visitorInteraction?.rating || null,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/comments', async (req, res, next) => {
  try {
    const post = await findPublishedPost(req.params.id, res);
    if (!post) return;

    const comments = await BlogCommentModel.find({ postId: post._id })
      .select('authorName content createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ comments });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/comments', async (req, res, next) => {
  try {
    const validation = validateBlogCommentInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const post = await findPublishedPost(req.params.id, res);
    if (!post) return;

    const recentCommentCount = await BlogCommentModel.countDocuments({
      visitorId: validation.value.visitorId,
      createdAt: { $gte: new Date(Date.now() - COMMENT_WINDOW_MS) },
    });
    if (recentCommentCount >= COMMENT_LIMIT_PER_WINDOW) {
      res.status(429).json({ error: 'Too many comments. Please try again later.' });
      return;
    }

    const comment = await BlogCommentModel.create({
      postId: post._id,
      ...validation.value,
    });
    await createNotificationRecord({
      recipientUid: 'admin',
      actorUid: validation.value.visitorId,
      actorName: validation.value.authorName,
      type: 'blog_comment',
      title: 'New blog comment',
      message: `${validation.value.authorName} commented on "${post.title}": ${validation.value.content}`,
      relatedId: String(post._id),
    });
    res.status(201).json({
      comment: {
        _id: comment._id,
        authorName: comment.authorName,
        content: comment.content,
        createdAt: comment.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/like', async (req, res, next) => {
  try {
    const validation = validateBlogLikeInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const post = await findPublishedPost(req.params.id, res);
    if (!post) return;
    const result = await saveInteraction(post._id, validation.value.visitorId, {
      liked: validation.value.liked,
    });
    if (validation.value.liked && result.changed) {
      await createNotificationRecord({
        recipientUid: 'admin',
        actorUid: validation.value.visitorId,
        actorName: 'Website visitor',
        type: 'blog_like',
        title: 'Blog post liked',
        message: `A visitor liked "${post.title}".`,
        relatedId: String(post._id),
      });
    }
    res.json({ interaction: result.summary });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/rating', async (req, res, next) => {
  try {
    const validation = validateBlogRatingInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const post = await findPublishedPost(req.params.id, res);
    if (!post) return;
    const result = await saveInteraction(post._id, validation.value.visitorId, {
      rating: validation.value.rating,
    });
    if (result.changed) {
      await createNotificationRecord({
        recipientUid: 'admin',
        actorUid: validation.value.visitorId,
        actorName: 'Website visitor',
        type: 'blog_rating',
        title: 'Blog post rating received',
        message: `A visitor rated "${post.title}" ${validation.value.rating}/5 stars.`,
        relatedId: String(post._id),
      });
    }
    res.json({ interaction: result.summary });
  } catch (err) {
    next(err);
  }
});

export default router;
