import { BuildWindow } from '../buildings/BuildWindow.tsx';
import { InventoryWindow } from '../items/InventoryWindow.tsx';
import { PeopleWindow } from '../people/PeopleWindow.tsx';
import { ResearchWindow } from '../research/ResearchWindow.tsx';
import type { HudOption } from './hudTypes.ts';

/** The options of the game, in the order of their buttons. To add one, write its window and add it here. */
export const HUD_OPTIONS: HudOption[] = [
  { id: 'buildings', label: 'Build', key: { code: 'KeyB', name: 'B' }, icon: 'build', Window: BuildWindow },
  { id: 'people', label: 'People', key: { code: 'KeyP', name: 'P' }, icon: 'people', Window: PeopleWindow },
  { id: 'research', label: 'Research', key: { code: 'KeyT', name: 'T' }, icon: 'research', Window: ResearchWindow },
  { id: 'inventory', label: 'Inventory', key: { code: 'KeyI', name: 'I' }, icon: 'bag', Window: InventoryWindow },
];
