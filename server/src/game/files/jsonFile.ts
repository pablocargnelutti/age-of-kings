import { readFile } from 'node:fs/promises';
import { GameFileError } from './GameFileError.ts';

export async function readJson(file: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (cause) {
    const reason = cause instanceof SyntaxError ? `invalid JSON, ${cause.message}` : 'cannot read the file';
    throw new GameFileError(`${file}: ${reason}`, { cause });
  }
}

export function asObject(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new GameFileError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

export function asString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value === '') throw new GameFileError(`${label} must be a text`);
  return value;
}

export function asNumber(value: unknown, label: string): number {
  if (typeof value !== 'number') throw new GameFileError(`${label} must be a number`);
  return value;
}

export function asPositiveNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || value <= 0) throw new GameFileError(`${label} must be a number greater than 0`);
  return value;
}

/** For example, a number of tiles. */
export function asWholeNumber(value: unknown, label: string, min = 0): number {
  if (!Number.isInteger(value) || (value as number) < min) {
    throw new GameFileError(`${label} must be a whole number, ${min} or more`);
  }
  return value as number;
}

export function asList(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0) throw new GameFileError(`${label} must be a list with something in it`);
  return value;
}

export function asBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new GameFileError(`${label} must be true or false`);
  return value;
}

export function asKnownIds(value: unknown, knownIds: Set<string>, label: string): string[] {
  if (!Array.isArray(value) || value.length === 0) throw new GameFileError(`${label} must be a list of ids`);
  return value.map((item: unknown) => {
    const id = asString(item, label);
    if (!knownIds.has(id)) throw new GameFileError(`${label} has the unknown id "${id}"`);
    return id;
  });
}
