import type { BuildingType } from '../../api/buildingApi.ts';
import { type CityEconomy, type ResourceType, stockAt } from '../../api/economyApi.ts';
import { canMove } from '../people/personState.ts';
import { formatDuration } from '../shared/formatDuration.ts';
import { Icon } from '../shared/Icon.tsx';
import { nameBuilding, nameOf } from '../shared/names.ts';
import { useNow } from '../shared/useNow.ts';
import { formatRate } from './formatRate.ts';
import { ResourceIcon } from './ResourceIcon.tsx';

export interface ResourceBarProps {
  economy: CityEconomy;
  resources: ResourceType[];
  buildingTypes: BuildingType[];
}

/**
 * What the city of the player has. It counts what is made meanwhile without asking the server. Each one is a button
 * only to show where its number comes from with the keyboard or a finger, and not just with a mouse.
 */
export function ResourceBar({ economy, resources, buildingTypes }: ResourceBarProps) {
  const now = useNow(economy.stock.some(({ perMinute }) => perMinute > 0));
  const working = economy.people.filter(({ task }) => task?.kind === 'work').length;
  const busy = economy.people.filter((person) => !canMove(person)).length;
  return (
    <section className="resource-bar" aria-label="Resources">
      {economy.stock.map(({ resource, capacity, perMinute }) => {
        const exact = stockAt(economy, resource, now);
        const amount = Math.floor(exact);
        const isFull = amount >= capacity;
        const name = nameOf(resources, resource);
        const sources = economy.workplaces.filter(({ produces, perMinute: made }) => produces === resource && made > 0);
        return (
          <button key={resource} type="button" className={`resource${isFull ? ' is-full' : ''}`}>
            <ResourceIcon resources={resources} id={resource} />
            <span className="visually-hidden">{name}</span>
            <span>
              <strong>{amount}</strong>
              <span className="capacity"> / {capacity}</span>
              <small>{isFull ? 'Full' : `+${formatRate(perMinute)} / min`}</small>
            </span>
            <span className="tip panel">
              <span className="tip-title">
                {name}
                <span className="gain">+{formatRate(perMinute)} per minute</span>
              </span>
              {sources.map(({ buildingId, workers, perMinute: made }) => (
                <span key={buildingId} className="between">
                  <span>
                    {nameBuilding(economy.buildings, buildingTypes, buildingId)}, {workers} {workers === 1 ? 'worker' : 'workers'}
                  </span>
                  <span className="gain">+{formatRate(made)}</span>
                </span>
              ))}
              {sources.length === 0 && <span>Nobody is making it now.</span>}
              <small>
                {isFull && 'There is no room for more.'}
                {!isFull && perMinute > 0 && `Full in ${formatDuration(((capacity - exact) / perMinute) * 60)}.`}
                {!isFull && perMinute === 0 && `There is room for ${capacity}.`}
              </small>
            </span>
          </button>
        );
      })}
      <button type="button" className="resource">
        <Icon name="people" />
        <span className="visually-hidden">People</span>
        <span>
          <strong>{economy.freePeople}</strong>
          <span className="capacity"> / {economy.people.length}</span>
          <small>Free</small>
        </span>
        <span className="tip panel">
          <span className="tip-title">People</span>
          <span className="between">
            <span>Free</span>
            <span>{economy.freePeople}</span>
          </span>
          <span className="between">
            <span>Working</span>
            <span>{working}</span>
          </span>
          <span className="between">
            <span>Studying, learning or making items</span>
            <span>{busy}</span>
          </span>
        </span>
      </button>
    </section>
  );
}
