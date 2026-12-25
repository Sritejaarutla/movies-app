import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  year: { type: Number, required: true },
  runtime: Number,
  certificate: String,
  genres: { type: [String], index: true },
  director: String,
  cast: [String],
  overview: String,
  language: String,
  popularity: { type: Number, default: 0, index: true },
  ratingSum: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
  art: { scene: String, colors: [String] },
  video: { type: String, required: true },
});
schema.methods.toCard = function () {
  const { slug, title, year, runtime, certificate, genres, overview, art, language } = this;
  const rating = this.ratingCount ? Math.round((this.ratingSum / this.ratingCount) * 10) / 10 : null;
  return { id: this.id, slug, title, year, runtime, certificate, genres, overview, art, language, rating, ratingCount: this.ratingCount };
};
export const Movie = mongoose.model('Movie', schema);
