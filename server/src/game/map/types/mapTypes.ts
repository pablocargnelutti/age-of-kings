/** A kind of ground. Each one is painted with its own color in `terrain.png`. */
export interface Terrain {
  id: string;
  color: string;
  /** Elevation, in tiles, used by maps that have no `elevation.png`. */
  elevation: number;
  /** Ids of the passabilities that its tiles can have. */
  passability: string[];
}

/** Who can cross a tile. Each one is painted with its own color in `passability.png`. */
export interface Passability {
  id: string;
  color: string;
  land: boolean;
  ship: boolean;
}

/** Something that can be gathered. Each one is painted with its own color in `resources.png`. */
export interface Resource {
  id: string;
  color: string;
}

/** A tile of the map, by its column and its row. */
export interface MapPlace {
  x: number;
  y: number;
}

/** Everything about one tile. */
export interface MapTile {
  terrain: Terrain;
  passability: Passability;
  resource: Resource;
}

/** What a client needs to know before it asks for chunks. */
export interface MapSummary {
  id: string;
  name: string;
  /** Size in tiles. */
  width: number;
  height: number;
  /** Tiles per chunk side. Chunks on the right and bottom edges can be smaller. */
  chunkSize: number;
  /** Highest point of the map, in tiles. */
  maxElevation: number;
  terrains: Terrain[];
  passabilities: Passability[];
  resources: Resource[];
}

/** The whole map reduced to a small image, for the minimap. Arrays go row by row, like in `MapChunk`. */
export interface MapOverview {
  width: number;
  height: number;
  /** Positions in `MapSummary.terrains`. */
  terrain: number[];
  /** Positions in `MapSummary.passabilities`. */
  passability: number[];
}

/**
 * A rectangular piece of the map. The arrays hold one value per tile, row by row:
 * the tile at (column, row) of the chunk is at index `row * width + column`.
 */
export interface MapChunk {
  chunkX: number;
  chunkY: number;
  width: number;
  height: number;
  /** Positions in `MapSummary.terrains`. */
  terrain: number[];
  /** Positions in `MapSummary.passabilities`. */
  passability: number[];
  /** Positions in `MapSummary.resources`. */
  resources: number[];
  /** In tiles. Sea level is 0. */
  elevation: number[];
}

/** Everything that a `GameMap` is made of. */
export interface GameMapData {
  id: string;
  name: string;
  width: number;
  height: number;
  terrains: Terrain[];
  passabilities: Passability[];
  resources: Resource[];
  /** One value per tile, row by row: a position in `terrains`. */
  terrainLayer: Uint8Array;
  /** One value per tile, row by row: a position in `passabilities`. */
  passabilityLayer: Uint8Array;
  /** One value per tile, row by row: a position in `resources`. */
  resourceLayer: Uint8Array;
  /** One value per tile, row by row: elevation in tiles. */
  elevationLayer: Float32Array;
  /** Where the cities of new players can appear. */
  starts: MapPlace[];
}
