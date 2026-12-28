import type { PlayerResearch, ResearchEffect, ResearchType, TimedEffect } from '../types/researchTypes.ts';

/** Everything that a player gains, each effect from the moment when its research is finished. */
export function findEffects(researchTypes: ResearchType[], known: PlayerResearch[]): TimedEffect[] {
  return known.flatMap(({ research, finishedAt }) => {
    // Research that is no longer in the rules has no effects.
    const effects = researchTypes.find(({ id }) => id === research)?.effects ?? [];
    return effects.map((effect) => ({ effect, since: finishedAt }));
  });
}

/** What to multiply by: 1.2 with 20 % more. `resource` is for the effects that depend on it. */
export function measureFactor(
  effects: ResearchEffect[],
  type: Exclude<ResearchEffect['type'], 'maxWorkers'>,
  resource?: string,
): number {
  let percent = 100;
  for (const effect of effects) {
    if (effect.type === 'maxWorkers' || effect.type !== type) continue;
    if (effect.type !== 'buildTime' && effect.resource !== undefined && effect.resource !== resource) continue;
    percent += effect.percent;
  }
  return Math.max(0, percent) / 100;
}

/** The total of the effects that add a number instead of a percent. */
export function addAmounts(effects: ResearchEffect[], type: 'maxWorkers'): number {
  return effects.reduce((total, effect) => (effect.type === type ? total + effect.amount : total), 0);
}
