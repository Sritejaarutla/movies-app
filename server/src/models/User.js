import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, select: false },
    firebaseUid: { type: String, unique: true, sparse: true },
    tokenVersion: { type: Number, default: 0 },
    watchlist: [{ type: mongoose.Types.ObjectId, ref: 'Movie' }],
  },
  { timestamps: true },
);
schema.methods.toPublic = function () {
  return { id: this.id, name: this.name, email: this.email, watchlist: this.watchlist.map(String) };
};
export const User = mongoose.model('User', schema);
