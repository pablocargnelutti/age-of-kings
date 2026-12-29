import { useEffect, useRef, useState } from 'react';
import type { CityEconomy, CraftPlace } from '../../api/economyApi.ts';
import { cancelItems, type ItemType, makeItems } from '../../api/itemApi.ts';
import { HudPopup } from '../hud/HudPopup.tsx';
import type { HudGame, HudPopupProps } from '../hud/hudTypes.ts';
import { describeAttributes, describeModifier } from '../modifiers/describeModifier.ts';
import { Cost } from '../resources/Cost.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { nameOf } from '../shared/names.ts';
import { useEconomyRequest } from '../shared/useEconomyRequest.ts';
import { useNow } from '../shared/useNow.ts';
import { CraftProgress } from './CraftProgress.tsx';
import { countAffordable, findCraftObstacle, multiplyCost } from './craftState.ts';
import { getItemPictures } from './getItemPictures.ts';

/** What can be made in a building of the player, and what is being made there. */
export function CraftPopup({ game, buildingId, onClose }: HudPopupProps & { buildingId: string }) {
  const { world, assets, economy, updateEconomy } = game;
  const now = useNow(true);
  const [pictures] = useState(() => getItemPictures(world.itemTypes, assets));
  const { send, isWaiting, problem } = useEconomyRequest(updateEconomy);

  const place = economy?.craftPlaces.find((other) => other.buildingId === buildingId);
  if (!economy || !place) return null;
  return (
    <HudPopup title={`Make items: ${nameOf(world.buildingTypes, place.buildingType)}`} onClose={onClose}>
      {problem && (
        <p role="alert" className="research-problem">
          {problem}
        </p>
      )}
      {place.current && (
        <CurrentOrder
          current={place.current}
          name={nameOf(world.itemTypes, place.current.item)}
          picture={pictures.get(place.current.item)}
          isWaiting={isWaiting}
          onCancel={() => void send(() => cancelItems(buildingId))}
        />
      )}
      <ul className="item-list is-wide">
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
    </HudPopup>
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
    <li className="item-card">
      <img src={picture} alt="" />
      <h3>{type.name}</h3>
      {type.description && <p>{type.description}</p>}
      {gains.map((text) => (
        <p key={text} className="gain">
          {text}
        </p>
      ))}
      <p>You have {owned}</p>
      <div className="stepper">
        <button type="button" aria-label={`Fewer: ${type.name}`} disabled={amount <= 1} onClick={() => setWanted(amount - 1)}>
          −
        </button>
        <strong role="status">{amount}</strong>
        <button type="button" aria-label={`More: ${type.name}`} disabled={amount >= most} onClick={() => setWanted(amount + 1)}>
          +
        </button>
      </div>
      <Cost cost={multiplyCost(type.cost, amount)} resources={resources} economy={economy} now={now} />
      <p>
        {formatDuration(type.craftSeconds * amount)}
        {type.crafters > 0 && `, ${type.crafters} ${type.crafters === 1 ? 'person' : 'people'}`}
      </p>
      {obstacle && <p className="is-missing">{obstacle}</p>}
      <button
        type="button"
        className="make"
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

/** Cancelling asks for confirmation, because the item that is half made is lost. */
function CurrentOrder({ current, name, picture, isWaiting, onCancel }: CurrentOrderProps) {
  const [isAsking, setIsAsking] = useState(false);
  const section = useRef<HTMLElement>(null);
  // On a phone, the button that started it can be far below.
  useEffect(() => {
    section.current!.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <section ref={section} className="current-order" aria-label="Being made">
      <img src={picture} alt="" />
      <div>
        <CraftProgress current={current} name={name} />
        {isAsking && <p role="alert">The one being made will be lost. The ones not started are paid back.</p>}
        <div className="actions">
          <button
            type="button"
            className={isAsking ? 'danger' : undefined}
            disabled={isWaiting}
            onClick={() => (isAsking ? onCancel() : setIsAsking(true))}
          >
            {isAsking ? 'Stop it' : 'Cancel'}
          </button>
          {isAsking && (
            <button type="button" onClick={() => setIsAsking(false)}>
              Go on
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
