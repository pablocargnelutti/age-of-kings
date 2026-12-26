import { useEffect, useRef, useState } from 'react';
import type { MapSummary } from '../api/mapApi.ts';
import type { MapAssets } from '../map/mapAssets.ts';
import { MapScene } from '../map/MapScene.ts';

/** Places the 3D map on the page, with the interface on top of it. */
export function MapView({ map, assets }: { map: MapSummary; assets: MapAssets }) {
  const container = useRef<HTMLDivElement>(null);
  const [connected, setConnected] = useState(true);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(() => {
    try {
      const scene = new MapScene({
        container: container.current!,
        map,
        assets,
        onConnectionChange: setConnected,
      });
      return () => scene.dispose();
    } catch (error) {
      console.error(error);
      setUnsupported(true);
    }
  }, [map, assets]);

  if (unsupported) {
    return <main className="message">This browser cannot show the map in 3D.</main>;
  }

  return (
    <main>
      <div ref={container} className="map" />
      <h1 className="map-name">{map.name}</h1>
      {!connected && (
        <p className="connection" role="status">
          Connection lost. Trying again…
        </p>
      )}
    </main>
  );
}
