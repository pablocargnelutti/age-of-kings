/** A file that prepares the game, like a map or a rule, has a mistake that whoever wrote it has to fix. */
export class GameFileError extends Error {
  override name = 'GameFileError';
}
