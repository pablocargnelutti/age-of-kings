import type { ItemType } from '../../api/itemApi.ts';
import { nameOf } from '../shared/names.ts';

/** What somebody gains when they hold a tool, such as "+25 % Farming". */
export function describeTool({ skill, percent }: NonNullable<ItemType['tool']>, skills: { id: string; name: string }[]): string {
  return `+${percent} % ${nameOf(skills, skill)}`;
}
