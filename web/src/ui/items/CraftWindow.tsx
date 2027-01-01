import { useEffect, useRef, useState } from 'react';
import type { CityEconomy, CraftPlace } from '../../api/economyApi.ts';
import { cancelItems, type ItemType, makeItems } from '../../api/itemApi.ts';
import type { GameWindowContentProps, HudGame } from '../hud/hudTypes.ts';
import { describeAttributes, describeModifier } from '../modifiers/describeModifier.ts';
import { Cost } from '../resources/Cost.tsx';
import { ConfirmButton } from '../shared/ConfirmButton.tsx';
import { GameWindow } from '../shared/GameWindow.tsx';
import { Icon } from '../shared/Icon.tsx';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { Problem } from '../shared/Problem.tsx';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';
import { CraftProgress } from './CraftProgress.tsx';
import { countAffordable, findCraftObstacle, multiplyCost } from './craftState.ts';
import { getItemPictures } from './getItemPictures.ts';

/** What can be made in a building of the player, and what is being made there. */
export function CraftWindow({ game, buildingId, onClose }: GameWindowContentProps & { buildingId: string }) {
  const { world, assets, economy, updateEconomy } = game;
  const now = useNow(true);
  const [pictures] = useState(() => getItemPictures(world.itemTypes, assets));
  const { send, isWaiting, problem } = useEconomyRequest(updateEconomy);

  const place = economy?.craftPlaces.find((other) => other.buildingId === buildingId);
  if (!economy || !place) return null;
  return (
    <GameWindow
      title="Make items"
      subtitle={nameBuilding(economy.buildings, world.buildingTypes, buildingId)}
      picture={<Icon name="hammer" />}
      onClose={onClose}
    >
      <Problem text={problem} />
      {place.current && (
        <CurrentOrder
          current={place.current}
          name={nameOf(world.itemTypes, place.current.item)}
          picture={pictures.get(place.current.item)}
          isWaiting={isWaiting}
          onCancel={() => void send(() => cancelItems(buildingId))}
        />
      )}
      <ul className="picture-list is-small">
        {place.itemTypes.map((type) => (
          <CraftCard
            key={type.id}
            type={type}
            place={place}
            game={game}
            economy={economy}
            picture={pictures.get(type.id)}
            now={now}
            isWaiting={isWaiting}
            onMake={(amount) => void send(() => makeItems(buildingId, type.id, amount))}
          />
        ))}
      </ul>
    </GameWindow>
  );
}

interface CraftCardProps {
  type: ItemType;
  place: CraftPlace;
  game: HudGame;
  economy: CityEconomy;
  picture: string | undefined;
  now: number;
  isWaiting: boolean;
  onMake: (amount: number) => void;
}

function CraftCard({ type, place, game, economy, picture, now, isWaiting, onMake }: CraftCardProps) {
  const { resources, researchTypes } = game.world;
  const [wanted, setWanted] = useState(1);
  const most = Math.max(1, countAffordable(type, economy, now));
  // After paying something else there can be less than what was chosen.
  const amount = Math.min(wanted, most);
  const obstacle = findCraftObstacle(type, place, economy, researchTypes, now);
  const gains = [
    ...describeAttributes(type.attributes, game.world),
    ...type.modifiers.map((modifier) => describeModifier(modifier, game.world)),
  ];
  const owned = economy.items.find(({ item }) => item === type.id)?.amount ?? 0;
  return (
    <li className="card picture-card">
      <img src={picture} alt="" />
      <h3>{type.name}</h3>
      {type.description && <p>{type.description}</p>}
      {gains.map((text) => (
        <p key={text} className="gain">
          {text}
        </p>
      ))}
      <small>You have {owned}</small>
      <div className="stepper">
        <button type="button" aria-label={`Fewer: ${type.name}`} disabled={amount <= 1} onClick={() => setWanted(amount - 1)}>
          −
        </button>
        <strong role="status">{amount}</strong>
        <button type="button" aria-label={`More: ${type.name}`} disabled={amount >= most} onClick={() => setWanted(amount + 1)}>
          +
        </button>
      </div>
      <Cost
        cost={multiplyCost(type.cost, amount)}
        seconds={type.craftSeconds * amount}
        resources={resources}
        economy={economy}
        now={now}
      />
      {type.crafters > 0 && (
        <small>
          Takes {type.crafters} {type.crafters === 1 ? 'person' : 'people'}
        </small>
      )}
      {obstacle && <p className="is-missing">{obstacle}</p>}
      <button
        type="button"
        className="button is-main"
        disabled={obstacle !== undefined || isWaiting}
        aria-label={`Make ${amount}: ${type.name}`}
        onClick={() => {
          setWanted(1);
          onMake(amount);
        }}
      >
        Make
      </button>
    </li>
  );
}

interface CurrentOrderProps {
  current: NonNullable<CraftPlace['current']>;
  name: string;
  picture: string | undefined;
  isWaiting: boolean;
  onCancel: () => void;
}

function CurrentOrder({ current, name, picture, isWaiting, onCancel }: CurrentOrderProps) {
  const section = useRef<HTMLElement>(null);
  // On a phone, the button that started it can be far below.
  useEffect(() => {
    section.current!.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <section ref={section} className="card current-order" aria-label="Being made">
      <img src={picture} alt="" />
      <div>
        <CraftProgress current={current} name={name} />
        <ConfirmButton
          label="Cancel"
          warning="The one being made will be lost. The ones not started are paid back."
          confirm="Stop it"
          keep="Go on"
          disabled={isWaiting}
          onConfirm={onCancel}
        />
      </div>
    </section>
  );
}
