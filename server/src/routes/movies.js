import { Router } from 'express';
import { z } from 'zod';
import { escapeRegex, HttpError, parse } from '../lib/http.js';
import { similarity } from '../lib/recommend.js';
import { Movie } from '../models/Movie.js';
import { Progress, Rating } from '../models/Activity.js';

const SORTS = {
  popular: { popularity: -1, _id: 1 },
  newest: { year: -1, popularity: -1, _id: 1 },
  title: { title: 1, _id: 1 },
};
const listQuery = z.object({
  q: z.string().trim().max(80).default(''),
  genre: z.string().max(30).default(''),
  sort: z.enum(['popular', 'newest', 'title', 'rating']).default('popular'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

export async function findMovie(slug) {
  const movie = await Movie.findOne({ slug: String(slug) });
  if (!movie) throw new HttpError(404, 'We could not find that film');
  return movie;
}

export function movieRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    const { q, genre, sort, page, limit } = parse(listQuery, req.query);
    const filter = genre ? { genres: genre } : {};
    // Every word has to match somewhere, so "meera thriller" narrows the search.
    if (q) {
      filter.$and = q.split(/\s+/).map((word) => {
        const rx = new RegExp(escapeRegex(word), 'i');
        return { $or: [{ title: rx }, { genres: rx }, { director: rx }, { cast: rx }, { language: rx }] };
      });
    }
    const skip = (page - 1) * limit;
    const [total, movies] = await Promise.all([
      Movie.countDocuments(filter),
      sort === 'rating'
        ? Movie.aggregate([
            { $match: filter },
            { $addFields: { avg: { $divide: ['$ratingSum', { $max: ['$ratingCount', 1] }] } } },
            { $sort: { avg: -1, ratingCount: -1, _id: 1 } },
            { $skip: skip },
            { $limit: limit },
          ]).then((docs) => docs.map((d) => Movie.hydrate(d)))
        : Movie.find(filter).sort(SORTS[sort]).skip(skip).limit(limit),
    ]);
    res.json({ movies: movies.map((m) => m.toCard()), total, page, pages: Math.ceil(total / limit) });
  });

  router.get('/genres', async (_req, res) => {
    res.json({ genres: (await Movie.distinct('genres')).sort() });
  });

  router.get('/:slug', async (req, res) => {
    const movie = await findMovie(req.params.slug);
    const others = await Movie.find({ _id: { $ne: movie._id }, genres: { $in: movie.genres } });
    const similar = others
      .sort((a, b) => similarity(movie, b) - similarity(movie, a) || b.popularity - a.popularity)
      .slice(0, 6);
    const mine = { user: req.user?._id, movie: movie._id };
    const [rating, progress] = req.user
      ? await Promise.all([Rating.findOne(mine), Progress.findOne(mine)])
      : [];
    res.json({
      movie: { ...movie.toCard(), director: movie.director, cast: movie.cast },
      similar: similar.map((m) => m.toCard()),
      myRating: rating?.value ?? null,
      progress: progress ? { seconds: progress.seconds, duration: progress.duration } : null,
    });
  });
  return router;
}
