import mongoose from 'mongoose';

const ref = (name) => ({ type: mongoose.Types.ObjectId, ref: name, required: true });

const rating = new mongoose.Schema(
  { user: ref('User'), movie: ref('Movie'), value: { type: Number, min: 1, max: 5, required: true } },
  { timestamps: true },
);
rating.index({ user: 1, movie: 1 }, { unique: true });

const progress = new mongoose.Schema(
  { user: ref('User'), movie: ref('Movie'), seconds: Number, duration: Number },
  { timestamps: true },
);
progress.index({ user: 1, movie: 1 }, { unique: true });

export const Rating = mongoose.model('Rating', rating);
export const Progress = mongoose.model('Progress', progress);
