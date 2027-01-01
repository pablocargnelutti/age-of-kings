import { useEffect, useState } from 'react';
import { demolish } from '../../api/buildingApi.ts';
import type { CitiesSummary } from '../../api/cityApi.ts';
import type { CityEconomy } from '../../api/economyApi.ts';
import { getGameProblem } from '../../api/gameProblems.ts';
import type { PlacedBuilding } from '../../map/buildings/CityModels.ts';
import { CraftStatus } from '../items/CraftStatus.tsx';
import { describeAttributes } from '../modifiers/describeModifier.ts';
import { WorkerControls } from '../people/WorkerControls.tsx';
import { StudyStatus } from '../research/StudyStatus.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';
import { TrainingStatus } from '../training/TrainingStatus.tsx';
import { UpgradeStatus } from './UpgradeStatus.tsx';

export interface BuildingPanelProps extends PlacedBuilding {
  world: CitiesSummary;
  /** Whether the player owns it and it can be demolished. */
  canDemolish: boolean;
  /** The one of the player who is looking, who may not own this building. */
  economy: CityEconomy | undefined;
  onEconomyChange: (economy: CityEconomy) => void;
  /** Shows what can be studied in this building. */
  onOpenResearch: () => void;
  /** Shows what can be made in this building. */
  onOpenCrafting: () => void;
  /** Shows what people can learn in this building. */
  onOpenTraining: () => void;
  onDemolished: () => void;
  onClose: () => void;
}

/** What the player can see about the selected building. */
export function BuildingPanel(props: BuildingPanelProps) {
  const { building, city, world, canDemolish, economy } = props;
  const { onEconomyChange, onOpenResearch, onOpenCrafting, onOpenTraining, onDemolished, onClose } = props;
  const { buildingTypes, researchTypes, itemTypes } = world;
  const secondsLeft = useSecondsUntil(building.finishesAt);
  const type = buildingTypes.find(({ id }) => id === building.type);
  const workplace = economy?.workplaces.find(({ buildingId }) => buildingId === building.id);
  const studyPlace = economy?.studyPlaces.find(({ buildingId }) => buildingId === building.id);
  const craftPlace = economy?.craftPlaces.find(({ buildingId }) => buildingId === building.id);
  const finished = economy?.buildings.find(({ buildingId }) => buildingId === building.id);
  return (
    <section className="selection-panel" aria-label="Selected building">
      <button type="button" className="close" aria-label="Close" onClick={onClose}>
        ×
      </button>
      <h2>
        {economy && finished
          ? nameBuilding(economy.buildings, buildingTypes, building.id)
          : nameOf(buildingTypes, building.type)}
      </h2>
      {type && secondsLeft > 0 && (
        <>
          <p>Under construction: {formatDuration(secondsLeft)} left</p>
          <progress aria-label="Construction" max={building.buildSeconds} value={building.buildSeconds - secondsLeft} />
        </>
      )}
      {economy && finished && type && (
        <UpgradeStatus
          building={finished}
          type={type}
          economy={economy}
          world={world}
          onEconomyChange={onEconomyChange}
        />
      )}
      {finished && describeAttributes(finished.attributes, world).map((text) => <p key={text}>{text}</p>)}
      {economy && workplace && (
        <WorkerControls
          workplace={workplace}
          skill={type?.work?.skill}
          economy={economy}
          world={world}
          onEconomyChange={onEconomyChange}
        />
      )}
      {studyPlace && <StudyStatus place={studyPlace} researchTypes={researchTypes} onOpen={onOpenResearch} />}
      {craftPlace && <CraftStatus place={craftPlace} itemTypes={itemTypes} onOpen={onOpenCrafting} />}
      {economy && finished && finished.trainingTypes.length > 0 && (
        <TrainingStatus buildingId={building.id} people={economy.people} onOpen={onOpenTraining} />
      )}
      <p>City of {city.playerName}</p>
      <p>
        Tile {building.x}, {building.y}
      </p>
      {canDemolish && <DemolishButton buildingId={building.id} isFinished={secondsLeft === 0} onDemolished={onDemolished} />}
    </section>
  );
}

/** Asks for confirmation before it demolishes, because the building does not come back. */
function DemolishButton(props: { buildingId: string; isFinished: boolean; onDemolished: () => void }) {
  const { buildingId, isFinished, onDemolished } = props;
  const [step, setStep] = useState<'idle' | 'asking' | 'waiting'>('idle');
  const [problem, setProblem] = useState<string>();
  const action = isFinished ? 'Demolish' : 'Cancel construction';

  const confirm = async () => {
    setStep('waiting');
    setProblem(undefined);
    try {
      await demolish(buildingId);
      onDemolished();
    } catch (error) {
      console.error(error);
      const cause = getGameProblem(error);
      // It was demolished from another window.
      if (cause === 'buildingNotFound') return onDemolished();
      setProblem(GAME_PROBLEMS[cause ?? 'noAnswer']);
      setStep('asking');
    }
  };

  if (step === 'idle') {
    return (
      <div className="actions">
        <button type="button" onClick={() => setStep('asking')}>
          {action}
        </button>
      </div>
    );
  }
  return (
    <>
      <p role="alert">{problem ?? (isFinished ? 'It will be gone for good.' : 'What is already built will be lost.')}</p>
      <div className="actions">
        <button type="button" className="danger" disabled={step === 'waiting'} onClick={() => void confirm()}>
          {action}
        </button>
        <button type="button" disabled={step === 'waiting'} onClick={() => setStep('idle')}>
          Keep it
        </button>
      </div>
    </>
  );
}

/** Counts down once per second, and stops at 0. */
function useSecondsUntil(time: number): number {
  const [now, setNow] = useState(Date.now);
  const isOver = now >= time;
  useEffect(() => {
    if (isOver) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isOver]);
  return Math.max(0, (time - now) / 1000);
}
