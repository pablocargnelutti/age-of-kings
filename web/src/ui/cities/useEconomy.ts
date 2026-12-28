import { useCallback, useEffect, useState } from 'react';
import { type CityEconomy, fetchEconomy } from '../../api/economyApi.ts';

const RETRY_DELAY_MS = 5000;
/** Browsers do not wait for longer than this. */
const LONGEST_WAIT_MS = 2 ** 31 - 1;

export interface LiveEconomy {
  /** `undefined` until the server answers. */
  economy: CityEconomy | undefined;
  /** Shows what the server has just answered. */
  update: (economy: CityEconomy) => void;
  /** Asks the server again, after something else changed the city. */
  refresh: () => void;
}

/** The people and resources of the player. It asks again when a building is finished, because that changes them. */
export function useEconomy(hasCity: boolean): LiveEconomy {
  const [economy, setEconomy] = useState<CityEconomy>();
  const [request, setRequest] = useState(0);
  const refresh = useCallback(() => setRequest((count) => count + 1), []);

  useEffect(() => {
    if (!hasCity) return;
    const controller = new AbortController();
    let retry: number | undefined;
    fetchEconomy(controller.signal).then(
      (answer) => {
        if (!controller.signal.aborted) setEconomy(answer);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        console.error(error);
        retry = window.setTimeout(refresh, RETRY_DELAY_MS);
      },
    );
    return () => {
      controller.abort();
      window.clearTimeout(retry);
    };
  }, [hasCity, request, refresh]);

  useEffect(() => {
    if (!economy || economy.changesAt === undefined) return;
    const wait = Math.min(LONGEST_WAIT_MS, Math.max(0, economy.changesAt - Date.now()));
    const timer = window.setTimeout(refresh, wait);
    return () => window.clearTimeout(timer);
  }, [economy, refresh]);

  return { economy, update: setEconomy, refresh };
}
