import type { CraftPlace } from '../../api/economyApi.ts';
import type { ItemType } from '../../api/itemApi.ts';
import { nameOf } from '../shared/names.ts';
import { CraftProgress } from './CraftProgress.tsx';

export interface CraftStatusProps {
  place: CraftPlace;
  itemTypes: ItemType[];
  onOpen: () => void;
}

/** What is being made in a building of the player, and the way to choose what to make. */
export function CraftStatus({ place: { current }, itemTypes, onOpen }: CraftStatusProps) {
  return (
    <>
      {current && <CraftProgress current={current} name={nameOf(itemTypes, current.item)} />}
      <div className="actions">
        <button type="button" onClick={onOpen}>
          Make items
        </button>
      </div>
    </>
  );
}
