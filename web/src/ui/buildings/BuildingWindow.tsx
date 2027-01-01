import { type ReactNode, useState } from 'react';
import { stockAt } from '../../api/economyApi.ts';
import type { PlacedBuilding } from '../../map/buildings/CityModels.ts';
import type { HudGame } from '../hud/hudTypes.ts';
import { CraftProgress } from '../items/CraftProgress.tsx';
import { describeAttributes } from '../modifiers/describeModifier.ts';
import { WorkersCard } from '../people/WorkersCard.tsx';
import { formatRate } from '../resources/formatRate.ts';
import { ResourceIcon } from '../resources/ResourceIcon.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { GameWindow } from '../shared/GameWindow.tsx';
import { Icon } from '../shared/Icon.tsx';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { ProgressBar } from '../shared/ProgressBar.tsx';
import { useNow } from '../shared/useNow.ts';
import { findTrainees } from '../training/trainingState.ts';
import { DemolishButton } from './DemolishButton.tsx';
import { getBuildingPictures } from './getBuildingPictures.ts';
import { UpgradeCard } from './UpgradeCard.tsx';

export interface BuildingWindowProps extends PlacedBuilding {
  game: HudGame;
  /** Whether the player owns it and it can be demolished. */
  canDemolish: boolean;
  /** Shows what can be studied in this building. */
  onOpenResearch: () => void;
  /** Shows what can be made in this building. */
  onOpenCrafting: () => void;
  /** Shows what people can learn in this building. */
  onOpenTraining: () => void;
  onDemolished: () => void;
  onClose: () => void;
}

/** What the player can see and do in a building. One of somebody else only says whose it is. */
export function BuildingWindow(props: BuildingWindowProps) {
  const { building, city, game, canDemolish, onOpenResearch, onOpenCrafting, onOpenTraining, onDemolished, onClose } = props;
  const { world, economy, assets, updateEconomy } = game;
  const [pictures] = useState(() => getBuildingPictures(world.buildingTypes, assets));
  const now = useNow(true);
  const secondsLeft = Math.max(0, (building.finishesAt - now) / 1000);
  const isHere = ({ buildingId }: { buildingId: string }) => buildingId === building.id;
  const type = world.buildingTypes.find(({ id }) => id === building.type);
  const workplace = economy?.workplaces.find(isHere);
  const studyPlace = economy?.studyPlaces.find(isHere);
  const craftPlace = economy?.craftPlaces.find(isHere);
  const finished = economy?.buildings.find(isHere);
  const trainees = economy && finished ? findTrainees(economy.people, building.id) : [];
  const stock = economy?.stock.find(({ resource }) => resource === workplace?.produces);
  const attributes = finished ? describeAttributes(finished.attributes, world) : [];

  const actions: ReactNode[] = [
    studyPlace && (
      <button key="research" type="button" className="button" onClick={onOpenResearch}>
        <Icon name="research" />
        Research
      </button>
    ),
    craftPlace && (
      <button key="craft" type="button" className="button" onClick={onOpenCrafting}>
        <Icon name="hammer" />
        Make items
      </button>
    ),
    finished && finished.trainingTypes.length > 0 && (
      <button key="train" type="button" className="button" onClick={onOpenTraining}>
        <Icon name="teach" />
        Train people
      </button>
    ),
    canDemolish && (
      <DemolishButton key="demolish" buildingId={building.id} isFinished={secondsLeft === 0} onDemolished={onDemolished} />
    ),
  ].filter(Boolean);

  const picture = pictures.get(building.type);
  return (
    <GameWindow
      title={
        economy && finished ? nameBuilding(economy.buildings, world.buildingTypes, building.id) : nameOf(world.buildingTypes, building.type)
      }
      subtitle={
        <>
          {finished && type && type.levels.length > 1 && (
            <span className="badge">
              Level {finished.level} of {type.levels.length}
            </span>
          )}
          City of {city.playerName}
        </>
      }
      picture={picture && <img src={picture} alt="" />}
      footer={actions.length > 0 && actions}
      onClose={onClose}
    >
      <div className="building-cards">
        {secondsLeft > 0 && (
          <section className="card">
            <h3>Under construction</h3>
            <p>{formatDuration(secondsLeft)} left</p>
            <ProgressBar label="Construction" max={building.buildSeconds} value={building.buildSeconds - secondsLeft} />
          </section>
        )}
        {attributes.length > 0 && (
          <section className="card">
            {attributes.map((text) => (
              <p key={text} className="attribute">
                <Icon name="shield" />
                {text}
              </p>
            ))}
          </section>
        )}
        {economy && workplace && stock && (
          <section className="card">
            <h3>Makes</h3>
            <p className="figure">
              <ResourceIcon resources={world.resources} id={workplace.produces} />
              <strong>{formatRate(workplace.perMinute)}</strong>
              {nameOf(world.resources, workplace.produces).toLowerCase()} per minute
            </p>
            <ProgressBar
              label="Stored in the city"
              max={stock.capacity}
              value={stockAt(economy, stock.resource, now)}
            />
            <p className="between">
              <span>Stored in the city</span>
              <strong>
                {Math.floor(stockAt(economy, stock.resource, now))} / {stock.capacity}
              </strong>
            </p>
          </section>
        )}
        {studyPlace?.current && (
          <section className="card">
            <h3>Studying {nameOf(world.researchTypes, studyPlace.current.research)}</h3>
            <p>{formatDuration(Math.max(0, (studyPlace.current.finishesAt - now) / 1000))} left</p>
            <ProgressBar
              label="Research"
              max={studyPlace.current.totalSeconds}
              value={studyPlace.current.totalSeconds - (studyPlace.current.finishesAt - now) / 1000}
            />
          </section>
        )}
        {craftPlace?.current && (
          <section className="card">
            <CraftProgress current={craftPlace.current} name={nameOf(world.itemTypes, craftPlace.current.item)} />
          </section>
        )}
        {trainees.length > 0 && (
          <section className="card">
            <h3>Learning here</h3>
            <p>{trainees.map(({ name }) => name).join(', ')}</p>
          </section>
        )}
        {economy && finished && type && (
          <UpgradeCard building={finished} type={type} economy={economy} world={world} onEconomyChange={updateEconomy} />
        )}
        {economy && workplace && (
          <WorkersCard
            workplace={workplace}
            skill={type?.work?.skill}
            economy={economy}
            world={world}
            onEconomyChange={updateEconomy}
          />
        )}
      </div>
    </GameWindow>
  );
}
