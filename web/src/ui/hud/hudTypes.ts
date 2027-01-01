import type { ComponentType } from 'react';
import type { BuildingType } from '../../api/buildingApi.ts';
import type { CitiesSummary } from '../../api/cityApi.ts';
import type { CityEconomy } from '../../api/economyApi.ts';
import type { MapAssets } from '../../map/shared/mapAssets.ts';
import type { IconName } from '../shared/Icon.tsx';

/** What the windows of the game can see and do. When an option needs something else, it is added here. */
export interface HudGame {
  world: CitiesSummary;
  assets: MapAssets;
  /** `undefined` until the server answers. */
  economy: CityEconomy | undefined;
  /** Shows what the server has just answered about the economy. */
  updateEconomy: (economy: CityEconomy) => void;
  /** Shows a building over the map, for the player to choose its place. */
  startPlacing: (type: BuildingType) => void;
}

export interface GameWindowContentProps {
  game: HudGame;
  onClose: () => void;
}

/** A button of the HUD, and the window that it opens. */
export interface HudOption {
  id: string;
  label: string;
  icon: IconName;
  /** The key that opens it, as in `KeyboardEvent.code`, and how it is written for the player. */
  key: { code: string; name: string };
  Window: ComponentType<GameWindowContentProps>;
}
