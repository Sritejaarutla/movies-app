import { useSearchParams } from 'react-router-dom';
import { Grid, Loading, Problem } from '../components/Card.jsx';
import { errorText, useGenresQuery, useMoviesQuery } from '../store/api.js';

export function Browse() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const genre = params.get('genre') ?? '';
  const sort = params.get('sort') ?? 'popular';
  const page = Number(params.get('page')) || 1;
  const { data: genres = [] } = useGenresQuery();
  const { data, error, isLoading, isFetching, refetch } = useMoviesQuery({ q, genre, sort, page });

  function set(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== 'page') next.delete('page');
    setParams(next);
    if (name === 'page') window.scrollTo(0, 0);
  }
  return (
    <div className="page">
      <h1>{q ? `Results for “${q}”` : 'Browse'}</h1>
      <div className="filters">
        <label>Genre
          <select value={genre} onChange={(e) => set('genre', e.target.value)}>
            <option value="">All genres</option>
            {genres.map((g) => <option key={g}>{g}</option>)}
          </select>
        </label>
        <label>Sort by
          <select value={sort} onChange={(e) => set('sort', e.target.value)}>
            <option value="popular">Most watched</option>
            <option value="rating">Top rated</option>
            <option value="newest">Newest</option>
            <option value="title">Title</option>
          </select>
        </label>
        {data && <p aria-live="polite">{data.total} {data.total === 1 ? 'film' : 'films'}</p>}
      </div>
      {isLoading && <Loading />}
      {error && <Problem text={errorText(error)} retry={refetch} />}
      {data && !error && (
        <div style={{ opacity: isFetching ? 0.6 : 1 }}>
          {data.movies.length ? <Grid movies={data.movies} /> : (
            <div className="note">
              <p>No films match. Try fewer words, or an actor’s name.</p>
              <button className="btn quiet" onClick={() => setParams({})}>Clear search and filters</button>
            </div>
          )}
          {data.pages > 1 && (
            <nav className="pager" aria-label="Pages">
              <button className="btn quiet" disabled={page <= 1} onClick={() => set('page', page - 1)}>Previous</button>
              <span>Page {page} of {data.pages}</span>
              <button className="btn quiet" disabled={page >= data.pages} onClick={() => set('page', page + 1)}>Next</button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
