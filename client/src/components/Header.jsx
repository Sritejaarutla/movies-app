import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { useMeQuery, useSignOutMutation } from '../store/api.js';

export function Header() {
  const { data: user, isLoading } = useMeQuery();
  const [signOut] = useSignOutMutation();
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  const navigate = useNavigate();
  useEffect(() => setText(q), [q]);

  function search(e) {
    e.preventDefault();
    navigate(text.trim() ? `/browse?q=${encodeURIComponent(text.trim())}` : '/browse');
  }
  return (
    <header className="top">
      <Link to="/" className="brand"><img src="/icon.svg" alt="" width="28" height="28" /><span>Movies App</span></Link>
      <nav>
        <NavLink to="/browse">Browse</NavLink>
        {user && <NavLink to="/watchlist">Watchlist</NavLink>}
      </nav>
      <form role="search" onSubmit={search}>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength="80"
          placeholder="Title, actor, director or genre" aria-label="Search films" />
      </form>
      {!isLoading && (user
        ? <button className="link" onClick={() => signOut().unwrap().then(() => window.location.assign('/'), () => {})}>Sign out</button>
        : <Link className="btn small" to="/sign-in">Sign in</Link>)}
    </header>
  );
}
