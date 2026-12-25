import { Router } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { z } from 'zod';
import { config } from '../config.js';
import { HttpError, parse } from '../lib/http.js';
import { startSession } from '../middleware/auth.js';
import { User } from '../models/User.js';

/** Checks the token's signature against Google's public keys. Needs only the project id. */
async function verifyWithFirebase(idToken) {
  if (!getApps().length) initializeApp({ projectId: config.firebase.projectId });
  return getAuth().verifyIdToken(idToken);
}

export function firebaseRoutes(verify = config.firebase && verifyWithFirebase) {
  const router = Router();

  router.post('/firebase', async (req, res) => {
    if (!verify) throw new HttpError(404, 'Google sign-in is not set up on this server');
    const { idToken } = parse(z.object({ idToken: z.string().min(1).max(5000) }), req.body);
    let claims;
    try {
      claims = await verify(idToken);
    } catch {
      throw new HttpError(401, 'Google sign-in failed. Please try again.');
    }
    if (!claims.email || !claims.email_verified) throw new HttpError(401, 'That Google email is not verified');
    const email = claims.email.toLowerCase();

    let user = await User.findOne({ firebaseUid: claims.uid });
    if (!user) {
      // Password sign-ups never prove they own the email. When Google does prove
      // it, the old password and sessions stop working, so nobody can register
      // someone else's address first and keep access to the account.
      user = await User.findOneAndUpdate(
        { email },
        { $set: { firebaseUid: claims.uid }, $unset: { passwordHash: 1 }, $inc: { tokenVersion: 1 } },
        { returnDocument: 'after' },
      );
    }
    user ??= await User.create({ name: claims.name || email.split('@')[0], email, firebaseUid: claims.uid });
    startSession(res, user);
    res.json({ user: user.toPublic() });
  });
  return router;
}
