import { useRef, useState } from 'react';
import type { CityEconomy, ResourceType, Workplace } from '../../api/economyApi.ts';
import { getGameProblem } from '../../api/gameProblems.ts';
import { assignWorkers } from '../../api/peopleApi.ts';
import { formatRate } from '../resources/formatRate.ts';
import { nameOf } from '../shared/names.ts';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';

export interface WorkerControlsProps {
  workplace: Workplace;
  economy: CityEconomy;
  resources: ResourceType[];
  onEconomyChange: (economy: CityEconomy) => void;
}

/** Puts people to work in a building of the player, or takes them out. */
export function WorkerControls(props: WorkerControlsProps) {
  const { workplace, economy, resources, onEconomyChange } = props;
  const { buildingId, produces, maxWorkers, typeMaxWorkers, perMinute } = workplace;
  /** What the player asked for, until the server answers. */
  const [wanted, setWanted] = useState<number>();
  const nextWanted = useRef<number>(undefined);
  const isSending = useRef(false);
  const [problem, setProblem] = useState<string>();
  const workers = wanted ?? workplace.workers;
  const names = economy.people
    .filter(({ task }) => task?.kind === 'work' && task.buildingId === buildingId)
    .map(({ name }) => name);
  /** Everybody who could work here: the ones who already do, and the free ones. */
  const available = workplace.workers + economy.freePeople;
  const most = Math.min(maxWorkers, available);
  const free = Math.max(0, available - workers);

  const change = async (count: number) => {
    setWanted(count);
    setProblem(undefined);
    nextWanted.current = count;
    // Several quick taps are sent together when the server answers the first one.
    if (isSending.current) return;
    isSending.current = true;
    try {
      while (nextWanted.current !== undefined) {
        const sent = nextWanted.current;
        nextWanted.current = undefined;
        onEconomyChange(await assignWorkers(buildingId, sent));
      }
    } catch (error) {
      console.error(error);
      nextWanted.current = undefined;
      setProblem(GAME_PROBLEMS[getGameProblem(error) ?? 'noAnswer']);
    } finally {
      isSending.current = false;
      setWanted(undefined);
    }
  };

  return (
    <div className="workers">
      <div className="stepper">
        <button type="button" aria-label="One worker less" disabled={workers <= 0} onClick={() => void change(workers - 1)}>
          −
        </button>
        <p role="status">
          <strong>
            {workers} / {maxWorkers}
          </strong>{' '}
          workers
        </p>
        <button type="button" aria-label="One worker more" disabled={workers >= most} onClick={() => void change(workers + 1)}>
          +
        </button>
      </div>
      <p>
        {free} of {economy.people.length} people are free
      </p>
      {names.length > 0 && <p>{names.join(', ')}</p>}
      <p>
        {nameOf(resources, produces)}: +{formatRate(perMinute)} per minute
      </p>
      {maxWorkers < typeMaxWorkers && <p>There is not enough {nameOf(resources, produces).toLowerCase()} around for more workers.</p>}
      {workers < maxWorkers && workers >= most && <p>Everybody in your city is already busy.</p>}
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
