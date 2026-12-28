import { type Amounts, type CityEconomy, type ResourceType, stockAt } from '../../api/economyApi.ts';
import { nameOf } from '../shared/names.ts';
import { ResourceIcon } from './ResourceIcon.tsx';

export interface CostProps {
  cost: Amounts;
  resources: ResourceType[];
  economy: CityEconomy;
  now: number;
}

/** A price, with what the city does not have in another color. */
export function Cost({ cost, resources, economy, now }: CostProps) {
  return (
    <p className="cost">
      {Object.entries(cost).map(([resource, price]) => (
        <span key={resource} className={stockAt(economy, resource, now) < price ? 'is-missing' : undefined}>
          <ResourceIcon resources={resources} id={resource} />
          {price} {nameOf(resources, resource).toLowerCase()}
        </span>
      ))}
    </p>
  );
}
