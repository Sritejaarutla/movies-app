/**
 * Content-based recommendations.
 *
 * Every rating, watchlist entry and watched film is a signal with a weight
 * (a 5-star rating pulls towards similar films, a 1-star rating pushes away).
 * Signals add up to a taste profile over genres, directors and cast, and unseen
 * films are ranked by how well they match it, with popularity as a tie breaker.
 */
const RATING_WEIGHT = { 1: -1.5, 2: -0.75, 3: 0.25, 4: 1, 5: 1.5 };
const FEATURE_WEIGHT = { genre: 1, director: 1.4, cast: 0.8 };

const features = (movie) => [
  ...movie.genres.map((v) => ['genre', v]),
  ['director', movie.director],
  ...movie.cast.map((v) => ['cast', v]),
];
const key = ([kind, value]) => `${kind}:${value}`;

export function similarity(a, b) {
  const own = new Set(features(a).map(key));
  return features(b).reduce((sum, f) => sum + (own.has(key(f)) ? FEATURE_WEIGHT[f[0]] : 0), 0);
}

export function buildSignals({ ratings = [], watchlist = [], progress = [] }) {
  const signals = new Map();
  for (const id of watchlist) signals.set(String(id), 0.6);
  for (const p of progress) {
    const share = p.duration ? Math.min(p.seconds / p.duration, 1) : 0;
    signals.set(String(p.movie), Math.max(signals.get(String(p.movie)) ?? 0, 0.3 + share * 0.5));
  }
  for (const r of ratings) signals.set(String(r.movie), RATING_WEIGHT[r.value]);
  return signals;
}

export function recommend(movies, signals, limit = 12) {
  const profile = new Map();
  const liked = [];
  for (const movie of movies) {
    const weight = signals.get(String(movie._id));
    if (!weight) continue;
    if (weight > 0) liked.push([movie, weight]);
    for (const f of features(movie)) profile.set(key(f), (profile.get(key(f)) ?? 0) + weight);
  }
  if (!liked.length) return [];

  return movies
    .filter((m) => !signals.has(String(m._id)))
    .map((movie) => {
      const list = features(movie);
      const match = list.reduce((s, f) => s + (profile.get(key(f)) ?? 0) * FEATURE_WEIGHT[f[0]], 0);
      return { movie, match: match / Math.sqrt(list.length) };
    })
    .filter((r) => r.match > 0)
    .sort((a, b) => b.match + b.movie.popularity / 200 - (a.match + a.movie.popularity / 200))
    .slice(0, limit)
    .map(({ movie }) => {
      const [closest] = liked
        .map(([m, w]) => ({ title: m.title, score: similarity(m, movie) * w }))
        .sort((a, b) => b.score - a.score);
      return { movie, because: closest.title };
    });
}
