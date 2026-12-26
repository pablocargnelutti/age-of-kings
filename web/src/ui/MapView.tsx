import { useEffect, useRef, useState } from 'react';
import type { MapOverview, MapSummary } from '../api/mapApi.ts';
import type { MapAssets } from '../map/mapAssets.ts';
import { MapScene, type Tile } from '../map/MapScene.ts';
import { TilePanel } from './TilePanel.tsx';

export interface MapViewProps {
  map: MapSummary;
  overview: MapOverview;
  assets: MapAssets;
}

/** Places the 3D map on the page, with the interface on top of it. */
export function MapView({ map, overview, assets }: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const minimap = useRef<HTMLCanvasElement>(null);
  const scene = useRef<MapScene>(null);
  const [connected, setConnected] = useState(true);
  const [unsupported, setUnsupported] = useState(false);
  const [tile, setTile] = useState<Tile>();

  useEffect(() => {
    try {
      const newScene = new MapScene({
        container: container.current!,
        minimap: minimap.current!,
        map,
        overview,
        assets,
        onConnectionChange: setConnected,
        onTileSelect: setTile,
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
  }, [map, overview, assets]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'KeyQ') scene.current?.turn(1);
      if (event.code === 'KeyE') scene.current?.turn(-1);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  if (unsupported) {
    return <main className="message">This browser cannot show the map in 3D.</main>;
  }

  const closeTile = () => {
    setTile(undefined);
    scene.current?.clearSelection();
  };

  return (
    <main>
      <div ref={container} className="map" />
      <h1 className="map-name">{map.name}</h1>
      {!connected && (
        <p className="connection" role="status">
          Connection lost. Trying again…
        </p>
      )}
      {tile && <TilePanel tile={tile} onClose={closeTile} />}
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
        <canvas ref={minimap} className="minimap" aria-label="Minimap" />
      </div>
    </main>
  );
}
