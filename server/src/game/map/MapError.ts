/** A map folder has a mistake that whoever made the map has to fix. */
export class MapError extends Error {
  override name = 'MapError';
}
