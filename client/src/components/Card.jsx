import { Link } from 'react-router-dom';
import { Art } from './Art.jsx';

/** The poster picture with its title, sized so the longest word always fits on one line. */
export function Poster({ movie }) {
  const longest = Math.max(...movie.title.split(' ').map((w) => w.length));
  return (
    <div className="poster">
      <Art movie={movie} />
      <span className="poster-title" aria-hidden="true" style={{ fontSize: `${Math.min(12.5, 118 / longest)}cqw` }}>{movie.title}</span>
      {movie.progress > 0 && <span className="bar" style={{ '--done': movie.progress }} />}
    </div>
  );
}

export function Card({ movie }) {
  return (
    <Link className="card" to={`/film/${movie.slug}`}>
      <Poster movie={movie} />
      <strong>{movie.title}</strong>
      <small>{movie.because ? `Because you liked ${movie.because}` : `${movie.year}, ${movie.genres[0]}`}</small>
    </Link>
  );
}

export function Row({ title, movies }) {
  if (!movies?.length) return null;
  return (
    <section className="row">
      <h2>{title}</h2>
      <div className="track">{movies.map((m) => <Card key={m.id} movie={m} />)}</div>
    </section>
  );
}

export const Grid = ({ movies }) => <div className="grid">{movies.map((m) => <Card key={m.id} movie={m} />)}</div>;

export const Loading = () => <p className="note" role="status">Loading…</p>;
export function Problem({ text, retry }) {
  return (
    <div className="note" role="alert">
      <p>{text}</p>
      {retry && <button className="btn" onClick={retry}>Try again</button>}
    </div>
  );
}
