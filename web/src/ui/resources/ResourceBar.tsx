import { type CityEconomy, type ResourceType, stockAt } from '../../api/economyApi.ts';
import { nameOf } from '../shared/names.ts';
import { useNow } from '../shared/useNow.ts';
import { formatRate } from './formatRate.ts';
import { ResourceIcon } from './ResourceIcon.tsx';

/** What the city of the player has. It counts what is made meanwhile without asking the server. */
export function ResourceBar({ economy, resources }: { economy: CityEconomy; resources: ResourceType[] }) {
  const now = useNow(economy.stock.some(({ perMinute }) => perMinute > 0));
  return (
    <section className="resource-bar" aria-label="Resources">
      {economy.stock.map((item) => {
        const amount = Math.floor(stockAt(economy, item.resource, now));
        const isFull = amount >= item.capacity;
        const name = nameOf(resources, item.resource);
        return (
          <p key={item.resource} title={`${name}: ${amount} of ${item.capacity}`} className={isFull ? 'is-full' : undefined}>
            <ResourceIcon resources={resources} id={item.resource} />
            <span className="visually-hidden">{name}</span>
            <span>
              <strong>{amount}</strong> / {item.capacity}
              <small>{isFull ? 'Full' : `+${formatRate(item.perMinute)} / min`}</small>
            </span>
          </p>
        );
      })}
      <p title={`${economy.freePeople} of ${economy.people.length} people are free`}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="#e9b48c">
          <circle cx="12" cy="7" r="4.5" />
          <path d="M3.5 21.5c0-5 3.5-8.5 8.5-8.5s8.5 3.5 8.5 8.5z" />
        </svg>
        <span className="visually-hidden">People</span>
        <span>
          <strong>{economy.freePeople}</strong> / {economy.people.length}
          <small>Free</small>
        </span>
      </p>
    </section>
  );
}
