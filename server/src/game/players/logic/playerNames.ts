const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 20;
/** Letters and numbers of any language, with single spaces, dots, hyphens or underscores between them. */
const NAME_PATTERN = /^[\p{L}\p{N}]+(?:[ ._-][\p{L}\p{N}]+)*$/u;

export function cleanPlayerName(name: string): string {
  return name.normalize('NFKC').trim();
}

export function isValidPlayerName(name: string): boolean {
  return name.length >= MIN_NAME_LENGTH && name.length <= MAX_NAME_LENGTH && NAME_PATTERN.test(name);
}
