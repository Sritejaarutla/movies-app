import { Link } from 'react-router-dom';
import { Art } from '../components/Art.jsx';
import { Loading, Problem, Row } from '../components/Card.jsx';
import { runtime } from '../format.js';
import { errorText, useHomeQuery, useMeQuery, useMoviesQuery } from '../store/api.js';

export function Home() {
  const { data: user } = useMeQuery();
  const { data: mine } = useHomeQuery(undefined, { skip: !user, refetchOnMountOrArgChange: true });
  const popular = useMoviesQuery({ limit: 13 });
  const { data: newest } = useMoviesQuery({ sort: 'newest', limit: 12 });
  const { data: top } = useMoviesQuery({ sort: 'rating', limit: 12 });

  if (popular.isLoading) return <Loading />;
  if (popular.error) return <Problem text={errorText(popular.error)} retry={popular.refetch} />;
  const [lead, ...rest] = popular.data.movies;
  if (!lead) return <Problem text="The catalogue is empty. Run npm run seed to add films." />;
  return (
    <>
      <section className="hero">
        <Art movie={lead} wide />
        <div className="hero-text">
          <h1>{lead.title}</h1>
          <p>{lead.overview}</p>
          <p className="facts">{lead.year}, {runtime(lead.runtime)}, {lead.language}</p>
          <div className="actions">
            <Link className="btn" to={`/watch/${lead.slug}`}>Play</Link>
            <Link className="btn quiet" to={`/film/${lead.slug}`}>Details</Link>
          </div>
        </div>
      </section>
      {user && <Row title="Continue watching" movies={mine?.continueWatching} />}
      {user && <Row title="Picked for you" movies={mine?.recommended} />}
      {user && mine && !mine.recommended.length && (
        <p className="hint">Rate a film or add one to your watchlist, and picks for you will show up here.</p>
      )}
      <Row title="Most watched" movies={rest} />
      <Row title="New releases" movies={newest?.movies} />
      <Row title="Top rated" movies={top?.movies} />
    </>
  );
}
