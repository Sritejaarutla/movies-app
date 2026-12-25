import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { errorText, useConfigQuery, useMeQuery, useSignInMutation } from '../store/api.js';

/** Firebase loads only when someone uses it, so everyone else gets a smaller page. */
async function googleToken(firebase) {
  const [{ initializeApp, getApps }, { getAuth, GoogleAuthProvider, signInWithPopup }] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]);
  const app = getApps()[0] ?? initializeApp(firebase);
  const result = await signInWithPopup(getAuth(app), new GoogleAuthProvider());
  return result.user.getIdToken();
}

export function SignIn() {
  const { data: user } = useMeQuery();
  const { data: config } = useConfigQuery();
  const [mode, setMode] = useState('login');
  const [signIn, { error, isLoading, reset }] = useSignInMutation();
  const [popupError, setPopupError] = useState('');
  const from = useLocation().state?.from ?? '/';
  if (user) return <Navigate to={from} replace />;
  const joining = mode === 'register';

  function submit(e) {
    e.preventDefault();
    signIn({ mode, ...Object.fromEntries(new FormData(e.target)) });
  }
  async function google() {
    setPopupError('');
    try {
      await signIn({ mode: 'firebase', idToken: await googleToken(config.firebase) });
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') setPopupError('Google sign-in did not finish. Please try again.');
    }
  }
  return (
    <div className="page narrow">
      <h1>{joining ? 'Create your account' : 'Sign in'}</h1>
      <form className="form" onSubmit={submit}>
        {joining && <label>Name<input name="name" autoComplete="name" required maxLength="60" /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password
          <input name="password" type="password" required minLength={joining ? 8 : undefined}
            autoComplete={joining ? 'new-password' : 'current-password'} />
          {joining && <small>At least 8 characters</small>}
        </label>
        {(error || popupError) && <p className="error" role="alert">{popupError || errorText(error)}</p>}
        <button className="btn" disabled={isLoading}>{joining ? 'Create account' : 'Sign in'}</button>
      </form>
      {config?.firebase && <button className="btn quiet wide" onClick={google} disabled={isLoading}>Continue with Google</button>}
      {config?.demo && !joining && (
        <button className="btn quiet wide" disabled={isLoading}
          onClick={() => signIn({ mode: 'login', email: 'demo@example.com', password: 'demo-password' })}>
          Use the demo account
        </button>
      )}
      <p>
        {joining ? 'Already have an account?' : 'New here?'}{' '}
        <button className="link" onClick={() => { reset(); setMode(joining ? 'login' : 'register'); }}>
          {joining ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </div>
  );
}
