import express from 'express';
import { KarmakandaArticleModel } from '../models/KarmakandaArticle.js';
import { RITUAL_CATEGORIES } from '../utils/karmakanda.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { section, category } = req.query;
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

    const filter = { isPublished: true };
    if (section) filter.ritualSection = section;
    if (category) filter.ritualCategory = category;
    const articles = await KarmakandaArticleModel.find(filter)
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ articles });
  } catch (error) {
    next(error);
  }
});

export default router;
