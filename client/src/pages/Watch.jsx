import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Loading, Problem } from '../components/Card.jsx';
import { errorText, useMovieQuery, useSaveProgressMutation } from '../store/api.js';

const SAVE_EVERY = 5; // seconds of playback

export function Watch() {
  const { slug } = useParams();
  const { data, error, isFetching } = useMovieQuery(slug, { refetchOnMountOrArgChange: true });
  const [saveProgress] = useSaveProgressMutation();
  const [broken, setBroken] = useState(false);
  const video = useRef(null);
  const last = useRef(0);

  function save() {
    const v = video.current;
    if (!v?.duration || Math.abs(v.currentTime - last.current) < 0.5) return;
    last.current = v.currentTime;
    saveProgress({ slug, seconds: v.currentTime, duration: v.duration });
  }
  const latest = useRef(save);
  latest.current = save;
  // Leaving the page or hiding the tab keeps the last few seconds too.
  const ready = !!data && !isFetching;
  useEffect(() => {
    if (!ready) return undefined;
    const element = video.current;
    const onHide = () => document.hidden && latest.current();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      video.current = element;
      latest.current();
    };
  }, [ready]);

  if (error) return <Problem text={errorText(error)} />;
  if (!ready) return <Loading />;
  const { movie, progress } = data;

  function resume() {
    const v = video.current;
    if (progress && progress.seconds < v.duration * 0.95) v.currentTime = progress.seconds;
    last.current = v.currentTime;
    v.play().catch(() => {}); // autoplay may be blocked: the controls still work
  }
  return (
    <div className="watch">
      <Link className="back" to={`/film/${slug}`}>← {movie.title}</Link>
      {broken ? <Problem text="This video could not be loaded." retry={() => setBroken(false)} /> : (
        <video ref={video} src={`/api/stream/${slug}`} controls playsInline onLoadedMetadata={resume}
          onError={() => setBroken(true)} onPause={save} onSeeked={save} onEnded={save}
          onTimeUpdate={(e) => Math.abs(e.target.currentTime - last.current) >= SAVE_EVERY && save()} />
      )}
    </div>
  );
}
