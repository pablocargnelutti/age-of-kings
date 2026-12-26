/** A number from 0 to 1 that is always the same for the same position, so the map never changes its look. */
export function randomAt(x: number, y: number, seed = 0): number {
  let hash = Math.imul(x + seed * 7919, 374761393) + Math.imul(y, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}
