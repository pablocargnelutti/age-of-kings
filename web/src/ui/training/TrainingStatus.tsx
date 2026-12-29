import type { Person } from '../../api/economyApi.ts';
import { findTrainees } from './trainingState.ts';

export interface TrainingStatusProps {
  buildingId: string;
  people: Person[];
  onOpen: () => void;
}

/** Who is learning in a building of the player, and the way to choose who learns what. */
export function TrainingStatus({ buildingId, people, onOpen }: TrainingStatusProps) {
  const trainees = findTrainees(people, buildingId);
  return (
    <>
      {trainees.length > 0 && <p>Learning: {trainees.map(({ name }) => name).join(', ')}</p>}
      <div className="actions">
        <button type="button" onClick={onOpen}>
          Train people
        </button>
      </div>
    </>
  );
}
