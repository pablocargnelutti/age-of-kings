import type { Passability } from '../../api/mapApi.ts';
import type { Tile } from '../../map/MapScene.ts';
import { Icon } from '../shared/Icon.tsx';

/** What the player can see about the selected tile. */
export function TilePanel({ tile, onClose }: { tile: Tile; onClose: () => void }) {
  const { x, y, terrain, passability } = tile;
  return (
    <section className="tile-panel panel" aria-label="Selected tile">
      <button type="button" className="close" aria-label="Close" onClick={onClose}>
        <Icon name="close" />
      </button>
      <h2>
        <Icon name="land" />
        {terrain.id}
      </h2>
      <p>{describePassability(passability)}</p>
      <p>
        Tile {x}, {y}
      </p>
    </section>
  );
}

function describePassability({ land, ship }: Passability): string {
  if (land && ship) return 'People on foot and ships can cross';
  if (land) return 'People on foot can cross';
  return ship ? 'Only ships can cross' : 'Nobody can cross';
}
