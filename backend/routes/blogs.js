import express from 'express';
import { BlogPostModel } from '../models/BlogPost.js';

const router = express.Router();
const BLOG_AUDIENCES = new Set(['pandits', 'users']);

router.get('/', async (req, res, next) => {
  try {
    const audience = req.query.audience;
    if (audience !== undefined && (typeof audience !== 'string' || !BLOG_AUDIENCES.has(audience))) {
      res.status(400).json({ error: 'Invalid blog category.' });
      return;
    }

    const filter = { isPublished: true };
    if (audience) filter.audience = audience;

    const posts = await BlogPostModel.find(filter)
      .select('title excerpt content audience publishedAt createdAt')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ posts });
  } catch (err) {
    next(err);
  }
});

export default router;
