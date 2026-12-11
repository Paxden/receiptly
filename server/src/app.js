import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import businessRoutes from './routes/business.js';
import receiptRoutes from './routes/receipts.js';
import publicRoutes, { servePublicPdf } from './routes/public.js';
import guestRoutes from './routes/guest.js';
import { notFound, errorHandler } from './middleware/errors.js';
import { slowRequestLog } from './middleware/timing.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  // Behind a proxy/load balancer (Render, Railway, Nginx...) the real client IP is in
  // X-Forwarded-For; without this the rate limiter would see every user as one IP.
  if (isProd) app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          // the receipt preview is a PDF in an iframe loaded from a blob: URL
          'frame-src': ["'self'", 'blob:'],
          // business logos come back as data: URLs
          'img-src': ["'self'", 'data:', 'blob:'],
          // HSTS (set by helmet) already forces HTTPS; this directive breaks plain-http previews
          'upgrade-insecure-requests': null,
        },
      },
    }),
  );
  app.use(
    cors({
      origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()),
      exposedHeaders: ['Content-Disposition'],
    }),
  );
  // gzip and Brotli for JSON, HTML, JS and CSS (PDFs and images are already compressed and are skipped)
  app.use(compression());
  app.use(slowRequestLog);
  app.use(express.json({ limit: '100kb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many attempts, please try again later' },
  });

  const publicLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many requests, please try again shortly' },
  });

  const guestLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Guest limit reached for now. Create a free account to keep going, or try again in an hour.' },
  });
  // password reset emails cost real sending quota, so keep that route on a tight leash
  const forgotLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 8,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many reset requests. Please try again in an hour.' },
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/public', publicLimiter, publicRoutes);
  app.get('/r/:token', publicLimiter, servePublicPdf); // short link used in WhatsApp messages
  app.use('/api/guest', guestLimiter, guestRoutes);
  app.use('/api/auth/forgot', forgotLimiter);
  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/businesses', businessRoutes);
  app.use('/api/receipts', receiptRoutes);
  app.use('/api', notFound);

  // Single-deploy mode: serve the built React app from the same server.
  const dist = path.resolve(process.env.CLIENT_DIST || path.join(here, '../../client/dist'));
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(
      express.static(dist, {
        index: false,
        setHeaders(res, file) {
          // hashed build files never change; everything else must be revalidated
          res.setHeader(
            'Cache-Control',
            file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
          );
        },
      }),
    );
    app.get('/{*splat}', (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
