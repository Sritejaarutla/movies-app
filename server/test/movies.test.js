import request from 'supertest';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createApp } from '../src/app.js';
import { recommend } from '../src/lib/recommend.js';
import { Movie } from '../src/models/Movie.js';
import { User } from '../src/models/User.js';
import { seed } from '../src/seed.js';
import { signedIn, startDb, stopDb } from './setup.js';

const app = createApp();
beforeAll(async () => {
  await startDb();
  await seed();
});
afterAll(stopDb);

test('search matches title, cast and genre, and treats regex characters as text', async () => {
  const find = async (q) => (await request(app).get('/api/movies').query({ q }).expect(200)).body;
  expect((await find('copper')).movies[0].title).toBe('Copper Sky');
  const both = await find('ruby science');
  expect(both.total).toBeGreaterThan(0);
  expect(both.movies.every((m) => m.genres.includes('Science Fiction'))).toBe(true);
  expect((await find('.*')).total).toBe(0);
  expect((await find('(')).total).toBe(0);
});

test('pages do not overlap and bad queries are refused', async () => {
  const page = async (n) => (await request(app).get(`/api/movies?limit=10&sort=rating&page=${n}`)).body.movies;
  const slugs = [...(await page(1)), ...(await page(2))].map((m) => m.slug);
  expect(new Set(slugs).size).toBe(20);
  await request(app).get('/api/movies?limit=5000').expect(400);
  await request(app).get('/api/movies/nope').expect(404);
});

test('rating twice replaces the first rating', async () => {
  const me = await signedIn(app);
  const before = await Movie.findOne({ slug: 'freight' });
  await me.put('/api/me/ratings/freight').send({ value: 2 }).expect(204);
  await me.put('/api/me/ratings/freight').send({ value: 5 }).expect(204);
  const after = await Movie.findOne({ slug: 'freight' });
  expect(after.ratingCount).toBe(before.ratingCount + 1);
  expect(after.ratingSum).toBe(before.ratingSum + 5);
  await me.put('/api/me/ratings/freight').send({ value: 9 }).expect(400);
});

test('watchlist, progress and recommendations follow what someone does', async () => {
  const me = await signedIn(app);
  expect((await me.get('/api/me/home')).body.recommended).toEqual([]);
  await me.put('/api/me/watchlist/mango-season').expect(204);
  await me.put('/api/me/watchlist/mango-season').expect(204);
  expect((await me.get('/api/me/watchlist')).body.movies).toHaveLength(1);
  await me.put('/api/me/ratings/house-of-small-hours').send({ value: 5 });
  await me.put('/api/me/progress/freight').send({ seconds: 10, duration: 40 }).expect(204);
  const home = (await me.get('/api/me/home')).body;
  expect(home.continueWatching[0]).toMatchObject({ slug: 'freight', progress: 0.25 });
  const slugs = home.recommended.map((m) => m.slug);
  expect(slugs).not.toContain('house-of-small-hours');
  expect(home.recommended.slice(0, 5).some((m) => m.genres.includes('Horror'))).toBe(true);
  await me.put('/api/me/progress/freight').send({ seconds: 40, duration: 40 });
  expect((await me.get('/api/me/home')).body.continueWatching).toEqual([]);
});

test('disliked films push similar ones out', () => {
  const film = (id, genre) => ({ _id: id, title: id, genres: [genre], cast: [], director: id, popularity: 50 });
  const films = [film('a', 'Horror'), film('b', 'Comedy'), film('c', 'Horror'), film('d', 'Comedy')];
  const picks = recommend(films, new Map([['a', -1.5], ['b', 1.5]]));
  expect(picks.map((p) => p.movie.title)).toEqual(['d']);
  expect(picks[0].because).toBe('b');
});

test('streaming needs an account and supports seeking', async () => {
  await request(app).get('/api/stream/freight').expect(401);
  const me = await signedIn(app);
  const res = await me.get('/api/stream/freight').set('Range', 'bytes=100-199').expect(206);
  expect(res.headers['content-type']).toBe('video/mp4');
  expect(res.headers['content-length']).toBe('100');
});

test('Google sign-in creates an account, and takes over an unproven password account', async () => {
  const verified = { uid: 'g1', email: 'owner@example.com', email_verified: true, name: 'Owner' };
  const google = createApp({
    verifyIdToken: async (t) => {
      if (t === 'good') return verified;
      if (t === 'unverified') return { ...verified, uid: 'g2', email_verified: false };
      throw new Error('bad token');
    },
  });
  const squatter = request.agent(google);
  const login = { email: 'owner@example.com', password: 'password123' };
  await squatter.post('/api/auth/register').send({ name: 'Squatter', ...login }).expect(201);
  await request(google).post('/api/auth/firebase').send({ idToken: 'forged' }).expect(401);
  await request(google).post('/api/auth/firebase').send({ idToken: 'unverified' }).expect(401);
  await request(google).post('/api/auth/firebase').send({ idToken: 'good' }).expect(200);
  expect((await squatter.get('/api/auth/me')).body.user).toBeNull();
  await request(google).post('/api/auth/login').send(login).expect(401);
  await request(google).post('/api/auth/firebase').send({ idToken: 'good' }).expect(200);
  expect(await User.countDocuments({ email: login.email })).toBe(1);
  await request(app).post('/api/auth/firebase').send({ idToken: 'good' }).expect(404);
});
