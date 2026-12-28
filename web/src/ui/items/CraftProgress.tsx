import type { CraftPlace } from '../../api/economyApi.ts';
import { formatDuration } from '../shared/formatDuration.ts';
import { useNow } from '../shared/useNow.ts';

/** How many items of an order are finished, and how long the rest will take. */
export function CraftProgress({ current, name }: { current: NonNullable<CraftPlace['current']>; name: string }) {
  const now = useNow(true);
  const total = current.amount * current.secondsEach;
  const secondsLeft = Math.max(0, (current.finishesAt - now) / 1000);
  return (
    <>
      <p>
        Making {name}: {current.made} of {current.amount} ready, {formatDuration(secondsLeft)} left
      </p>
      <progress aria-label={name} max={total} value={total - secondsLeft} />
    </>
  );
}
