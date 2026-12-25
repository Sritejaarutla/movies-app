import { Link } from 'react-router-dom';
import { Grid, Loading, Problem } from '../components/Card.jsx';
import { errorText, useWatchlistQuery } from '../store/api.js';

export function Watchlist() {
  const { data, error, isLoading, refetch } = useWatchlistQuery();
  return (
    <div className="page">
      <h1>Watchlist</h1>
      {isLoading && <Loading />}
      {error && <Problem text={errorText(error)} retry={refetch} />}
      {data && (data.movies.length ? <Grid movies={data.movies} /> : (
        <div className="note"><p>Nothing saved yet.</p><Link className="btn" to="/browse">Find a film</Link></div>
      ))}
    </div>
  );
}
