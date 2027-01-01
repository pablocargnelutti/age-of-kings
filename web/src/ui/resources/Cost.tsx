import { type Amounts, type CityEconomy, type ResourceType, stockAt } from '../../api/economyApi.ts';
import { formatDuration } from '../shared/formatDuration.ts';
import { Icon } from '../shared/Icon.tsx';
import { nameOf } from '../shared/names.ts';
import { ResourceIcon } from './ResourceIcon.tsx';

export interface CostProps {
  cost: Amounts;
  /** What it takes. */
  seconds: number;
  resources: ResourceType[];
  economy: CityEconomy;
  now: number;
}

/** A price and a time, with what the city does not have in another color. */
export function Cost({ cost, seconds, resources, economy, now }: CostProps) {
  const prices = Object.entries(cost);
  return (
    <span className="cost">
      {prices.length === 0 && <span>Free</span>}
      {prices.map(([resource, price]) => (
        <span
          key={resource}
          title={nameOf(resources, resource)}
          className={stockAt(economy, resource, now) < price ? 'is-missing' : undefined}
        >
          <ResourceIcon resources={resources} id={resource} />
          {price}
          <span className="visually-hidden"> {nameOf(resources, resource).toLowerCase()}</span>
        </span>
      ))}
      <span title="Time">
        <Icon name="clock" />
        {formatDuration(seconds)}
      </span>
    </span>
  );
}
