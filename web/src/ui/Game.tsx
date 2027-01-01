import { useEffect, useState } from 'react';
import { enterWorld, type CitiesSummary } from '../api/cityApi.ts';
import { fetchMapOverview, fetchMapSummary, type MapOverview, type MapSummary } from '../api/mapApi.ts';
import type { Player } from '../api/sessionApi.ts';
import { loadMapAssets, type MapAssets } from '../map/shared/mapAssets.ts';
import { MapView } from './MapView.tsx';
import { ServerDown } from './shared/ServerDown.tsx';

/** Loads the world and shows it. */
export function Game({ player }: { player: Player }) {
  const [loaded, setLoaded] = useState<{ map: MapSummary; overview: MapOverview; world: CitiesSummary; assets: MapAssets }>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchMapSummary(controller.signal),
      fetchMapOverview(controller.signal),
      enterWorld(controller.signal),
      loadMapAssets(),
    ]).then(
      ([map, overview, world, assets]) => {
        if (!controller.signal.aborted) setLoaded({ map, overview, world, assets });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        console.error(error);
        setFailed(true);
      },
    );
    return () => controller.abort();
  }, [attempt]);

  if (loaded) return <MapView {...loaded} playerId={player.id} />;

  if (failed) {
    const retry = () => {
      setFailed(false);
      setAttempt(attempt + 1);
    };
    return <ServerDown onRetry={retry} />;
  }

  return (
    <main className="message">
      <p className="panel">Loading the map…</p>
    </main>
  );
}
