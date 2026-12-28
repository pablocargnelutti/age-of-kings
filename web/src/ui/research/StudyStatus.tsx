import type { StudyPlace } from '../../api/economyApi.ts';
import type { ResearchType } from '../../api/researchApi.ts';
import { formatDuration } from '../shared/formatDuration.ts';
import { nameOf } from '../shared/names.ts';
import { useNow } from '../shared/useNow.ts';

export interface StudyStatusProps {
  place: StudyPlace;
  researchTypes: ResearchType[];
  onOpen: () => void;
}

/** What is being studied in a building of the player, and the way to choose what comes next. */
export function StudyStatus({ place: { current }, researchTypes, onOpen }: StudyStatusProps) {
  const now = useNow(current !== undefined);
  const type = researchTypes.find(({ id }) => id === current?.research);
  const secondsLeft = current ? Math.max(0, (current.finishesAt - now) / 1000) : 0;
  return (
    <>
      {current && (
        <p>
          Studying {nameOf(researchTypes, current.research)}: {formatDuration(secondsLeft)} left
        </p>
      )}
      {current && type && (
        <progress aria-label="Research" max={type.researchSeconds} value={type.researchSeconds - secondsLeft} />
      )}
      <div className="actions">
        <button type="button" onClick={onOpen}>
          Research
        </button>
      </div>
    </>
  );
}
