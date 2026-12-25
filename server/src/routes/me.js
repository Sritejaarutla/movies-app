import { Router } from 'express';
import { z } from 'zod';
import { parse } from '../lib/http.js';
import { buildSignals, recommend } from '../lib/recommend.js';
import { requireAuth } from '../middleware/auth.js';
import { Progress, Rating } from '../models/Activity.js';
import { Movie } from '../models/Movie.js';
import { User } from '../models/User.js';
import { findMovie } from './movies.js';

const ratingBody = z.object({ value: z.number().int().min(1).max(5) });
const progressBody = z
  .object({ seconds: z.number().min(0).max(86_400), duration: z.number().positive().max(86_400) })
  .refine((v) => v.seconds <= v.duration + 1, 'seconds is past the end of the film');
const FINISHED = 0.95;

export function meRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get('/home', async (req, res) => {
    const user = req.user._id;
    const [movies, ratings, progress] = await Promise.all([
      Movie.find(),
      Rating.find({ user }),
      Progress.find({ user }).sort({ updatedAt: -1 }),
    ]);
    const byId = new Map(movies.map((m) => [m.id, m]));
    const watching = progress.filter((p) => p.seconds < p.duration * FINISHED && byId.has(String(p.movie)));
    const signals = buildSignals({ ratings, progress, watchlist: req.user.watchlist });
    res.json({
      continueWatching: watching.slice(0, 12).map((p) => ({
        ...byId.get(String(p.movie)).toCard(),
        progress: p.seconds / p.duration,
      })),
      recommended: recommend(movies, signals).map(({ movie, because }) => ({ ...movie.toCard(), because })),
    });
  });

  router.get('/watchlist', async (req, res) => {
    const movies = await Movie.find({ _id: { $in: req.user.watchlist } });
    const order = req.user.watchlist.map(String);
    movies.sort((a, b) => order.indexOf(b.id) - order.indexOf(a.id));
    res.json({ movies: movies.map((m) => m.toCard()) });
  });

  router.put('/watchlist/:slug', async (req, res) => {
    const movie = await findMovie(req.params.slug);
    await User.updateOne({ _id: req.user._id }, { $addToSet: { watchlist: movie._id } });
    res.status(204).end();
  });

  router.delete('/watchlist/:slug', async (req, res) => {
    const movie = await findMovie(req.params.slug);
    await User.updateOne({ _id: req.user._id }, { $pull: { watchlist: movie._id } });
    res.status(204).end();
  });

  router.put('/ratings/:slug', async (req, res) => {
    const { value } = parse(ratingBody, req.body);
    const movie = await findMovie(req.params.slug);
    // The old rating comes back atomically, so the running total stays right
    // even when the same person rates twice at once.
    const old = await Rating.findOneAndUpdate(
      { user: req.user._id, movie: movie._id },
      { value },
      { upsert: true, returnDocument: 'before' },
    );
    await Movie.updateOne(
      { _id: movie._id },
      { $inc: { ratingSum: value - (old?.value ?? 0), ratingCount: old ? 0 : 1 } },
    );
    res.status(204).end();
  });

  router.put('/progress/:slug', async (req, res) => {
    const body = parse(progressBody, req.body);
    const movie = await findMovie(req.params.slug);
    await Progress.updateOne({ user: req.user._id, movie: movie._id }, body, { upsert: true });
    res.status(204).end();
  });
  return router;
}
