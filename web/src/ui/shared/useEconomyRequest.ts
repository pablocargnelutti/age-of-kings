import { useState } from 'react';
import type { CityEconomy } from '../../api/economyApi.ts';
import { getGameProblem } from '../../api/gameProblems.ts';
import { GAME_PROBLEMS } from './problemTexts.ts';

/** Sends what the player asks for, and shows the economy that the server answers. `problem` says why it was rejected. */
export function useEconomyRequest(updateEconomy: (economy: CityEconomy) => void) {
  const [isWaiting, setIsWaiting] = useState(false);
  const [problem, setProblem] = useState<string>();

  const send = async (request: () => Promise<CityEconomy>) => {
    setIsWaiting(true);
    setProblem(undefined);
    try {
      updateEconomy(await request());
    } catch (error) {
      console.error(error);
      setProblem(GAME_PROBLEMS[getGameProblem(error) ?? 'noAnswer']);
    } finally {
      setIsWaiting(false);
    }
  };
  return { send, isWaiting, problem };
}
