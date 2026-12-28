/** A number from 0 to 1 that is always the same for the same position, so the map never changes its look. */
export function randomAt(x: number, y: number, seed = 0): number {
  let hash = Math.imul(x + seed * 7919, 374761393) + Math.imul(y, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/** Like `randomAt`, but it changes gradually from one position to the next. */
export function smoothRandomAt(x: number, y: number, seed = 0): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const right = ease(x - column);
  const down = ease(y - row);
  const top = randomAt(column, row, seed) * (1 - right) + randomAt(column + 1, row, seed) * right;
  const bottom =
    randomAt(column, row + 1, seed) * (1 - right) + randomAt(column + 1, row + 1, seed) * right;
  return top * (1 - down) + bottom * down;
}

function ease(value: number): number {
  return value * value * (3 - 2 * value);
}
