import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler, HttpError } from './lib/http.js';
import { loadUser, requireAuth } from './middleware/auth.js';
import { authRoutes } from './routes/auth.js';
import { firebaseRoutes } from './routes/firebase.js';
import { meRoutes } from './routes/me.js';
import { findMovie, movieRoutes } from './routes/movies.js';

const client = fileURLToPath(new URL('../../client/dist', import.meta.url));
const videos = fileURLToPath(new URL('../media', import.meta.url));

const firebaseSources = config.firebase
  ? {
      scriptSrc: ["'self'", 'https://apis.google.com'],
      connectSrc: ["'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'],
      frameSrc: [`https://${config.firebase.authDomain}`],
    }
  : {};

export function createApp({ verifyIdToken } = {}) {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.use(
    helmet({
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // Google's sign-in popup
      strictTransportSecurity: config.cookieSecure,
      contentSecurityPolicy: {
        directives: { ...firebaseSources, ...(config.cookieSecure ? {} : { upgradeInsecureRequests: null }) },
      },
    }),
  );

  const api = express.Router();
  api.use(express.json({ limit: '20kb' }), loadUser);
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.get('/config', (_req, res) => res.json({ firebase: config.firebase, demo: config.demo }));
  api.use('/auth', authRoutes(), firebaseRoutes(verifyIdToken));
  api.use('/movies', movieRoutes());
  api.use('/me', meRoutes());
  // sendFile answers Range requests, which is what makes seeking work.
  api.get('/stream/:slug', requireAuth, async (req, res, next) => {
    const movie = await findMovie(req.params.slug);
    res.sendFile(movie.video, { root: videos, headers: { 'Cache-Control': 'private, max-age=3600' } }, (err) => {
      if (err && !res.headersSent) next(err);
    });
  });
  api.use(() => {
    throw new HttpError(404, 'Not found');
  });
  app.use('/api', api);

  if (existsSync(client)) {
    app.use('/assets', express.static(`${client}/assets`, { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(client));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: client }));
  }
  app.use(errorHandler);
  return app;
}
