import cors from 'cors';
import express from 'express';
import { connectDB, getDbStatus, isDbConnected, requireDb } from './config/db.js';
import { sanitizeRequestBody } from './middleware/auth.js';
import analyticsRoutes from './routes/analytics.js';
import adminRoutes from './routes/admin.js';
import bookingRoutes from './routes/bookings.js';
import blogRoutes from './routes/blogs.js';
import karmakandaRoutes from './routes/karmakanda.js';
import notificationRoutes from './routes/notifications.js';
import panditRoutes from './routes/pandits.js';
import userRoutes from './routes/users.js';

export function createApiRouter() {
  const api = express.Router();

  api.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const allowed = new Set(
          [
            process.env.FRONTEND_URL,
            process.env.APP_URL,
            'http://localhost:3000',
            'http://127.0.0.1:3000',
            'http://localhost:5173',
            'http://127.0.0.1:5173',
          ].filter(Boolean)
        );
        if (allowed.has(origin) || origin.endsWith('.run.app')) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  api.use(express.json({ limit: '1mb' }));
  api.use(sanitizeRequestBody);

  api.get('/health', async (req, res) => {
    if (!isDbConnected()) {
      await connectDB({ force: req.query?.retry === '1' });
    }
    const status = getDbStatus();
    res.json({
      status: 'ok',
      ...status,
    });
  });

  api.use(requireDb);

  api.use('/analytics', analyticsRoutes);
  api.use('/users', userRoutes);
  api.use('/blogs', blogRoutes);
  api.use('/karmakanda', karmakandaRoutes);
  api.use('/pandits', panditRoutes);
  api.use('/bookings', bookingRoutes);
  api.use('/notifications', notificationRoutes);
  api.use('/admin', adminRoutes);

  api.use((err, _req, res, _next) => {
    if (err?.name === 'CastError') {
      res.status(400).json({ error: 'Invalid record identifier.' });
      return;
    }
    const status = err?.status || 500;
    const message =
      err instanceof Error ? err.message : 'Unexpected server error.';
    if (status >= 500) {
      console.error('[API Error]', err);
    }
    res.status(status).json({ error: message });
  });

  return api;
}

export function createBackendApp() {
  const app = express();
  app.use('/api', createApiRouter());
  return app;
}
