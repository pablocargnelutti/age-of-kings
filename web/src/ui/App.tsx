import { useEffect, useState } from 'react';
import { fetchMapSummary, type MapSummary } from '../api/mapApi.ts';
import { MapView } from './MapView.tsx';

export function App() {
  const [map, setMap] = useState<MapSummary>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchMapSummary(controller.signal).then(setMap, (error: unknown) => {
      if (controller.signal.aborted) return;
      console.error(error);
      setFailed(true);
    });
    return () => controller.abort();
  }, [attempt]);

  if (map) return <MapView map={map} />;

  if (failed) {
    const retry = () => {
      setFailed(false);
      setAttempt(attempt + 1);
    };
    return (
      <main className="message">
        <p>The server is not answering.</p>
        <button type="button" onClick={retry}>
          Try again
        </button>
      </main>
    );
  }

  return <main className="message">Loading the map…</main>;
}
