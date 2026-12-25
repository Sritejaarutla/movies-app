import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { catalogue } from './catalogue.js';
import { config } from './config.js';
import { Movie } from './models/Movie.js';
import { User } from './models/User.js';

/** Adds missing films. Films that already exist keep their ratings. */
export async function seed() {
  await Movie.bulkWrite(
    catalogue.map((film) => ({
      updateOne: { filter: { slug: film.slug }, update: { $setOnInsert: film }, upsert: true },
    })),
  );
  if (config.demo) {
    await User.updateOne(
      { email: 'demo@example.com' },
      { $setOnInsert: { name: 'Demo', passwordHash: await bcrypt.hash('demo-password', 10) } },
      { upsert: true },
    );
  }
}
export const seedIfEmpty = async () => {
  if (!(await Movie.estimatedDocumentCount())) await seed();
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mongoose.connect(config.mongoUri);
  await seed();
  console.log(`Catalogue ready: ${await Movie.countDocuments()} films`);
  await mongoose.disconnect();
}
