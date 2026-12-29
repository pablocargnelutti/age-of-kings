import { BuildingsPopup } from '../buildings/BuildingsPopup.tsx';
import { InventoryPopup } from '../items/InventoryPopup.tsx';
import { PeoplePopup } from '../people/PeoplePopup.tsx';
import { ResearchPopup } from '../research/ResearchPopup.tsx';
import type { HudOption } from './hudTypes.ts';

/** The options of the game, in the order of their buttons. To add one, write its popup and add it here. */
export const HUD_OPTIONS: HudOption[] = [
  {
    id: 'buildings',
    label: 'Buildings',
    key: { code: 'KeyB', name: 'B' },
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3 2 11.5h2.6V21h5.6v-6h3.6v6h5.6v-9.5H22L18 8.1V4h-2.8v1.7z" />
      </svg>
    ),
    Popup: BuildingsPopup,
  },
  {
    id: 'people',
    label: 'People',
    key: { code: 'KeyP', name: 'P' },
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8.500 3.500a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM1 20.500c0-4.500 3-7.500 7.500-7.500s7.500 3 7.500 7.500zM16 5a3.500 3.500 0 1 1-.500 7 6 6 0 0 0 .500-7zM16.500 13.500c4 0 6.500 2.700 6.500 7h-5c0-2.900-.600-5.200-2.500-7z" />
      </svg>
    ),
    Popup: PeoplePopup,
  },
  {
    id: 'research',
    label: 'Research',
    key: { code: 'KeyT', name: 'T' },
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11.2 5.800C8.7 4 5.5 3.5 2 4v14.500c3.5-.5 6.7 0 9.2 1.800zm1.6 0C15.3 4 18.5 3.5 22 4v14.500c-3.5-.5-6.7 0-9.2 1.800z" />
      </svg>
    ),
    Popup: ResearchPopup,
  },
  {
    id: 'inventory',
    label: 'Inventory',
    key: { code: 'KeyI', name: 'I' },
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 6V5c0-2 1.500-3 4-3s4 1 4 3v1c2.500.5 4 2.500 4 5v2h-6v-1.500h-4V13H4v-2c0-2.500 1.500-4.500 4-5zm2-.3h4V5c0-.7-.7-1-2-1s-2 .3-2 1zM4 15h6v2h4v-2h6v7H4z" />
      </svg>
    ),
    Popup: InventoryPopup,
  },
];
