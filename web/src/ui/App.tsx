import { useEffect, useState } from 'react';
import { fetchMapOverview, fetchMapSummary, type MapOverview, type MapSummary } from '../api/mapApi.ts';
import { loadMapAssets, type MapAssets } from '../map/mapAssets.ts';
import { MapView } from './MapView.tsx';

export function App() {
  const [loaded, setLoaded] = useState<{ map: MapSummary; overview: MapOverview; assets: MapAssets }>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchMapSummary(controller.signal),
      fetchMapOverview(controller.signal),
      loadMapAssets(),
    ]).then(
      ([map, overview, assets]) => {
        if (!controller.signal.aborted) setLoaded({ map, overview, assets });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        console.error(error);
        setFailed(true);
      },
    );
    return () => controller.abort();
  }, [attempt]);

  if (loaded) return <MapView {...loaded} />;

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
