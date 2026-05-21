import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import { sessionMiddleware } from './config/session';
import { mountRoutes } from './routes';

export function buildApp(): express.Express {
  const app = express();

  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          // Vite injecte du style inline en dev ; en prod ce serait à durcir
          // côté frontend (extraire les styles) si on veut retirer 'unsafe-inline'.
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https:'],
          scriptSrc: ["'self'"],
          connectSrc: [
            "'self'",
            'https://accounts.google.com',
            'https://oauth2.googleapis.com',
            'https://www.googleapis.com',
          ],
          frameSrc: ["'self'", 'https://accounts.google.com'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'", 'https://accounts.google.com'],
        },
      },
    }),
  );
  // CORS conditionnel : /api/public est ouvert au monde (formulaire web), le
  // reste reste verrouillé sur FRONTEND_ORIGIN avec credentials.
  const publicCors = cors({ origin: true, credentials: false });
  const privateCors = cors({ origin: env.FRONTEND_ORIGIN, credentials: true });
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/public')) publicCors(req, res, next);
    else privateCors(req, res, next);
  });
  app.use(requestLogger);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(sessionMiddleware);

  // Rate limiting agressif sur les endpoints d'auth (brute force / abus du flow OAuth)
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Trop de requêtes, réessaie plus tard.' } },
  });
  // Rate limiting TRÈS agressif sur /api/public (anti-spam formulaire web)
  const publicLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Trop de soumissions, réessaie plus tard.' } },
  });
  // Limite globale plus permissive sur le reste de l'API
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Trop de requêtes, réessaie plus tard.' } },
  });
  app.use('/api/auth', authLimiter);
  app.use('/api/public', publicLimiter);
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'crm-atelier21', env: env.NODE_ENV });
  });

  mountRoutes(app);

  app.use(errorHandler);

  return app;
}
