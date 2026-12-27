import { useEffect, useRef, useState } from 'react';
import type { CitiesSummary } from '../api/cityApi.ts';
import type { MapOverview, MapSummary } from '../api/mapApi.ts';
import type { MapAssets } from '../map/mapAssets.ts';
import { MapScene, type Selection } from '../map/MapScene.ts';
import { BuildingPanel } from './BuildingPanel.tsx';
import { TilePanel } from './TilePanel.tsx';

export interface MapViewProps {
  map: MapSummary;
  overview: MapOverview;
  world: CitiesSummary;
  playerId: string;
  assets: MapAssets;
}

/** Places the 3D map on the page, with the interface on top of it. */
export function MapView({ map, overview, world, playerId, assets }: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const minimap = useRef<HTMLCanvasElement>(null);
  const scene = useRef<MapScene>(null);
  const [connected, setConnected] = useState(true);
  const [unsupported, setUnsupported] = useState(false);
  const [selection, setSelection] = useState<Selection>();
  const hasCity = world.cities.some((city) => city.playerId === playerId);

  useEffect(() => {
    try {
      const newScene = new MapScene({
        container: container.current!,
        minimap: minimap.current!,
        map,
        overview,
        world,
        playerId,
        assets,
        onConnectionChange: setConnected,
        onSelect: setSelection,
      });
      scene.current = newScene;
      return () => {
        scene.current = null;
        newScene.dispose();
      };
    } catch (error) {
      console.error(error);
      setUnsupported(true);
    }
  }, [map, overview, world, playerId, assets]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'KeyQ') scene.current?.turn(1);
      if (event.code === 'KeyE') scene.current?.turn(-1);
      if (event.code === 'KeyH') scene.current?.goToOwnCity();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  if (unsupported) {
    return <main className="message">This browser cannot show the map in 3D.</main>;
  }

  const closeSelection = () => {
    setSelection(undefined);
    scene.current?.clearSelection();
  };

  return (
    <main>
      <div ref={container} className="map" />
      <h1 className="map-name">{map.name}</h1>
      <div className="notices" role="status">
        {!connected && <p>Connection lost. Trying again…</p>}
        {!hasCity && <p>This world is full, so you have no city yet. You can look around.</p>}
      </div>
      {selection && 'tile' in selection && <TilePanel tile={selection.tile} onClose={closeSelection} />}
      {selection && 'building' in selection && <BuildingPanel {...selection.building} onClose={closeSelection} />}
      <div className="navigation">
        <button type="button" title="Turn (Q)" aria-label="Turn clockwise" onClick={() => scene.current?.turn(1)}>
          ↻
        </button>
        <button
          type="button"
          title="Turn (E)"
          aria-label="Turn counterclockwise"
          onClick={() => scene.current?.turn(-1)}
        >
          ↺
        </button>
        {hasCity && (
          <button type="button" title="My city (H)" aria-label="Go to my city" onClick={() => scene.current?.goToOwnCity()}>
            ⌂
          </button>
        )}
        <canvas ref={minimap} className="minimap" aria-label="Minimap" />
      </div>
    </main>
  );
}
