import { useState } from 'react';
import { HudPopup } from '../hud/HudPopup.tsx';
import type { HudPopupProps } from '../hud/hudTypes.ts';
import { describeAttributes, describeModifier } from '../modifiers/describeModifier.ts';
import { nameOf } from '../shared/names.ts';
import { getItemPictures } from './getItemPictures.ts';

/** Every item of the game, with how many the player has. */
export function InventoryPopup({ game: { world, assets, economy }, onClose }: HudPopupProps) {
  const [pictures] = useState(() => getItemPictures(world.itemTypes, assets));

  /** How many are still being made, in all the buildings. */
  const countComing = (id: string) =>
    economy!.craftPlaces.reduce((total, { current }) => (current?.item === id ? total + current.amount - current.made : total), 0);

  return (
    <HudPopup title="Inventory" onClose={onClose}>
      {!economy && <p>Loading…</p>}
      {economy && (
        <ul className="item-list">
          {world.itemTypes.map(({ id, name, madeAt, modifiers }) => {
            const { amount = 0, inUse = 0, attributes = {} } = economy.items.find(({ item }) => item === id) ?? {};
            const coming = countComing(id);
            return (
              <li key={id} className={amount === 0 ? 'item-card is-empty' : 'item-card'}>
                <img src={pictures.get(id)} alt="" />
                <strong className="amount">{amount}</strong>
                <h3>{name}</h3>
                {inUse > 0 && <p>{inUse} in use</p>}
                {[...describeAttributes(attributes, world), ...modifiers.map((modifier) => describeModifier(modifier, world))].map(
                  (text) => (
                    <p key={text}>{text}</p>
                  ),
                )}
                {coming > 0 && <p className="coming">{coming} being made</p>}
                <p>{nameOf(world.buildingTypes, madeAt)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </HudPopup>
  );
}
