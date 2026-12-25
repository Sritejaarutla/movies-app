import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Art } from '../components/Art.jsx';
import { Loading, Poster, Problem, Row } from '../components/Card.jsx';
import { clock, runtime } from '../format.js';
import { errorText, useMeQuery, useMovieQuery, useRateMovieMutation, useSaveMovieMutation } from '../store/api.js';

export function Film() {
  const { slug } = useParams();
  const { data, error, isLoading } = useMovieQuery(slug, { refetchOnMountOrArgChange: true });
  const { data: user } = useMeQuery();
  const [save, saving] = useSaveMovieMutation();
  const [rate, rating] = useRateMovieMutation();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (isLoading) return <Loading />;
  if (error) return <Problem text={errorText(error)} />;
  const { movie, similar, myRating, progress } = data;
  const saved = user?.watchlist.includes(movie.id);
  const member = (action) => () => (user ? action() : navigate('/sign-in', { state: { from: pathname } }));
  const resume = progress && progress.seconds > 2 && progress.seconds < progress.duration * 0.95;
  const failed = saving.error || rating.error;

  return (
    <>
      <article className="film">
        <div className="backdrop"><Art movie={movie} wide /></div>
        <div className="film-body">
          <Poster movie={movie} />
          <div>
            <h1>{movie.title}</h1>
            <p className="facts">
              {movie.year}, {runtime(movie.runtime)}, {movie.language}, rated {movie.certificate}
            </p>
            <p className="overview">{movie.overview}</p>
            <div className="actions">
              <Link className="btn" to={`/watch/${slug}`}>{resume ? `Resume from ${clock(progress.seconds)}` : 'Play'}</Link>
              <button className="btn quiet" aria-pressed={!!saved} disabled={saving.isLoading}
                onClick={member(() => save({ slug, saved: !saved }))}>
                {saved ? 'Remove from watchlist' : 'Add to watchlist'}
              </button>
            </div>
            <fieldset className="stars">
              <legend>{myRating ? 'Your rating' : 'Rate this film'}</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} aria-label={`${n} out of 5`} aria-pressed={myRating === n} disabled={rating.isLoading}
                  className={n <= (myRating ?? 0) ? 'on' : ''} onClick={member(() => rate({ slug, value: n }))}>★</button>
              ))}
              <span>{movie.rating?.toFixed(1)} average from {movie.ratingCount} ratings</span>
            </fieldset>
            {failed && <p className="error" role="alert">{errorText(failed)}</p>}
            <dl>
              <dt>Director</dt><dd><Link to={`/browse?q=${encodeURIComponent(movie.director)}`}>{movie.director}</Link></dd>
              <dt>Cast</dt>
              <dd>{movie.cast.map((c) => <Link key={c} to={`/browse?q=${encodeURIComponent(c)}`}>{c}</Link>)}</dd>
              <dt>Genres</dt>
              <dd>{movie.genres.map((g) => <Link key={g} to={`/browse?genre=${encodeURIComponent(g)}`}>{g}</Link>)}</dd>
            </dl>
          </div>
        </div>
      </article>
      <Row title="More like this" movies={similar} />
    </>
  );
}
