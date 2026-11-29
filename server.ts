import http from 'node:http';
import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import { env } from './backend/config/env';
import { connectDatabase } from './backend/config/db';
import { seedCatalogIfEmpty } from './backend/scripts/seed';
import { initSocketIO } from './backend/services/socketService';
import { startInventoryCronJob } from './backend/jobs/inventoryCron';
import { apiRateLimiter } from './backend/middleware/rateLimit';
import authRoutes from './backend/routes/authRoutes';
import menuRoutes from './backend/routes/menuRoutes';
import cartRoutes from './backend/routes/cartRoutes';
import orderRoutes from './backend/routes/orderRoutes';
import adminRoutes from './backend/routes/adminRoutes';

async function startServer() {
  await connectDatabase();
  await seedCatalogIfEmpty();
  startInventoryCronJob();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin, localhost, and configured client URLs
        if (!origin) return callback(null, true);
        if (
          origin.includes('localhost') ||
          origin.includes('127.0.0.1') ||
          origin.endsWith('.run.app') ||
          origin.endsWith('.onrender.com') ||
          origin === env.clientUrl
        ) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'fornace-pizza-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/menu', menuRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/admin', adminRoutes);

  // Unknown API routes return JSON 404
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Server Error]', err);
    res.status(500).json({ error: err.message || 'Internal server error.' });
  });

  const httpServer = http.createServer(app);
  initSocketIO(httpServer);

  if (env.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = env.port || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`[Server] Fornace Artisan Pizza running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
