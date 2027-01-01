import { useState } from 'react';
import type { GameWindowContentProps } from '../hud/hudTypes.ts';
import { describeAttributes, describeModifier } from '../modifiers/describeModifier.ts';
import { GameWindow } from '../shared/GameWindow.tsx';
import { Icon } from '../shared/Icon.tsx';
import { nameOf } from '../shared/names.ts';
import { getItemPictures } from './getItemPictures.ts';

/** Every item of the game, with how many the player has. */
export function InventoryWindow({ game: { world, assets, economy }, onClose }: GameWindowContentProps) {
  const [pictures] = useState(() => getItemPictures(world.itemTypes, assets));

  /** How many are still being made, in all the buildings. */
  const countComing = (id: string) =>
    economy!.craftPlaces.reduce((total, { current }) => (current?.item === id ? total + current.amount - current.made : total), 0);

  return (
    <GameWindow title="Inventory" subtitle="What your city has made" picture={<Icon name="bag" />} onClose={onClose}>
      {!economy && <p>Loading…</p>}
      {economy && (
        <ul className="picture-list is-small">
          {world.itemTypes.map(({ id, name, madeAt, modifiers }) => {
            const { amount = 0, inUse = 0, attributes = {} } = economy.items.find(({ item }) => item === id) ?? {};
            const coming = countComing(id);
            return (
              <li key={id} className={`card picture-card${amount === 0 ? ' is-empty' : ''}`}>
                <img src={pictures.get(id)} alt="" />
                <strong className="amount">{amount}</strong>
                <h3>{name}</h3>
                {[...describeAttributes(attributes, world), ...modifiers.map((modifier) => describeModifier(modifier, world))].map(
                  (text) => (
                    <p key={text} className="gain">
                      {text}
                    </p>
                  ),
                )}
                {inUse > 0 && <p>{inUse} in use</p>}
                {coming > 0 && <p>{coming} being made</p>}
                <small>Made at: {nameOf(world.buildingTypes, madeAt)}</small>
              </li>
            );
          })}
        </ul>
      )}
    </GameWindow>
  );
}
