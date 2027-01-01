import { GameFileError } from '../../shared/GameFileError.ts';
import { asList, asNumber, asObject, assertUniqueIds, asString, readJson } from '../../shared/jsonFile.ts';
import type { Attributes, AttributeType, Modifier, ModifierTarget } from '../types/modifierTypes.ts';

const TARGET_KEYS = ['building', 'item', 'research', 'training', 'tag'] as const;
const MODIFIER_KEYS = ['attribute', 'percent', 'amount', 'resource', 'skill', 'target'];

export async function readAttributeTypes(file: string): Promise<AttributeType[]> {
  const types = asList(await readJson(file), `${file}:`).map((item, index): AttributeType => {
    const entry = asObject(item, `${file}: entry ${index}`);
    const id = asString(entry.id, `${file}: "id" of entry ${index}`);
    return { id, name: asString(entry.name, `${file}: "name" of "${id}"`) };
  });
  assertUniqueIds(types, file);
  return types;
}

/** The modifiers of a research, a tool or a level. `scope` is only for the levels of buildings. */
export function readModifiers(value: unknown, label: string, { hasScope = false } = {}): Modifier[] {
  if (!Array.isArray(value)) throw new GameFileError(`${label} must be a list`);
  return value.map((item: unknown): Modifier => {
    const entry = asObject(item, `${label}: each one`);
    rejectUnknownKeys(entry, hasScope ? [...MODIFIER_KEYS, 'scope'] : MODIFIER_KEYS, label);
    const modifier: Modifier = { attribute: asString(entry.attribute, `${label}, "attribute",`) };
    if ((entry.percent === undefined) === (entry.amount === undefined)) {
      throw new GameFileError(`${label}: "${modifier.attribute}" must have "percent" or "amount", and not both`);
    }
    if (entry.percent !== undefined) {
      modifier.percent = asNumber(entry.percent, `${label}, "percent",`);
      if (modifier.percent < -100) throw new GameFileError(`${label}, "percent", must be -100 or more`);
    }
    if (entry.amount !== undefined) modifier.amount = asNumber(entry.amount, `${label}, "amount",`);
    if (entry.resource !== undefined) modifier.resource = asString(entry.resource, `${label}, "resource",`);
    if (entry.skill !== undefined) modifier.skill = asString(entry.skill, `${label}, "skill",`);
    if (entry.target !== undefined) modifier.target = readTarget(entry.target, `${label}, "target",`);
    if (entry.scope !== undefined) {
      if (entry.scope !== 'city') throw new GameFileError(`${label}, "scope", can only be "city"`);
      modifier.scope = 'city';
    }
    return modifier;
  });
}

/** The attributes that something has from the beginning. */
export function readAttributes(value: unknown, label: string): Attributes {
  const entries = Object.entries(asObject(value, label));
  return Object.fromEntries(entries.map(([id, amount]) => [id, asNumber(amount, `${label}, "${id}",`)]));
}

function readTarget(value: unknown, label: string): ModifierTarget {
  const entry = asObject(value, label);
  rejectUnknownKeys(entry, TARGET_KEYS, label);
  const target: ModifierTarget = {};
  for (const key of TARGET_KEYS) {
    if (entry[key] !== undefined) target[key] = asString(entry[key], `${label} "${key}",`);
  }
  return target;
}

/** A misspelled key would make a modifier change more things than it says. */
function rejectUnknownKeys(entry: Record<string, unknown>, known: readonly string[], label: string): void {
  const unknown = Object.keys(entry).find((key) => !known.includes(key));
  if (unknown) throw new GameFileError(`${label} has the unknown property "${unknown}". It can have: ${known.join(', ')}`);
}
