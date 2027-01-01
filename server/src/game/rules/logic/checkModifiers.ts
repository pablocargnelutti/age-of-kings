import { BUILT_IN_ATTRIBUTES, type BuiltInAttribute, isFor } from '../../modifiers/logic/modifiers.ts';
import type { Attributes, Modifier, Subject } from '../../modifiers/types/modifierTypes.ts';
import type { Amounts } from '../../resources/types/resourceTypes.ts';
import { GameFileError } from '../../shared/GameFileError.ts';
import type { GameRules } from '../types/ruleTypes.ts';

/** A number of the rules that modifiers can change. */
interface Trait {
  attribute: string;
  subject: Subject;
  resource?: string;
}

/**
 * Fails if something names an attribute that does not exist, or if a modifier names something unknown or would never
 * change anything, such as the production of a building where nobody works.
 */
export function checkModifiers(rules: GameRules): void {
  const { buildingTypes, itemTypes, researchTypes, skills, attributeTypes } = rules;
  const custom = attributeTypes.map(({ id }) => id);
  const repeated = custom.find((id) => (BUILT_IN_ATTRIBUTES as readonly string[]).includes(id));
  if (repeated) throw new GameFileError(`attributes.json: "${repeated}" is already an attribute of the game`);
  const checkAttributes = (file: string, { id, attributes }: { id: string; attributes: Attributes }) => {
    const unknown = Object.keys(attributes).find((attribute) => !custom.includes(attribute));
    if (unknown) throw new GameFileError(`${file}: "attributes" of "${id}" has "${unknown}", which is not in attributes.json`);
  };
  for (const type of buildingTypes) checkAttributes('buildings.json', type);
  for (const type of itemTypes) checkAttributes('items.json', type);

  const traits = listTraits(rules);
  for (const { id, modifiers } of researchTypes) {
    for (const modifier of modifiers) check(modifier, `research.json: "modifiers" of "${id}"`, traits, rules);
  }
  for (const { id, levels } of buildingTypes) {
    // Without a scope, a level only changes its own building and what happens there.
    const own = traits.filter(({ subject }) => subject.building === id);
    levels.forEach(({ modifiers }, index) => {
      const label = `buildings.json: "modifiers" of level ${index + 1} of "${id}"`;
      for (const modifier of modifiers) check(modifier, label, modifier.scope === 'city' ? traits : own, rules);
    });
  }

  for (const { id, modifiers } of itemTypes) checkPersonal(modifiers, `items.json: "modifiers" of "${id}"`, rules);
  for (const { name, modifiers } of skills.levels) {
    checkPersonal(modifiers, `skills.json: "modifiers" of the level "${name}"`, rules);
    if (modifiers.some(({ skill }) => skill !== undefined)) {
      throw new GameFileError(`skills.json: "modifiers" of the level "${name}" cannot have a "skill": it is the one of the level`);
    }
  }
}

function check(modifier: Modifier, label: string, traits: Trait[], rules: GameRules): void {
  const { attribute, resource, target = {}, percent } = modifier;
  checkNames(modifier, label, rules);
  if (attribute === 'performance' && percent === undefined) {
    throw new GameFileError(`${label}: "performance" needs a "percent"`);
  }
  const known: [string | undefined, string, { id: string }[]][] = [
    [resource, 'resource', rules.resources],
    [target.building, 'building', rules.buildingTypes],
    [target.item, 'item', rules.itemTypes],
    [target.research, 'research', rules.researchTypes],
    [target.training, 'training', rules.trainingTypes],
  ];
  for (const [id, kind, things] of known) {
    if (id !== undefined && !things.some((thing) => thing.id === id)) {
      throw new GameFileError(`${label} has the unknown ${kind} "${id}"`);
    }
  }
  const changes = traits.some(
    (trait) =>
      trait.attribute === attribute &&
      (resource === undefined || trait.resource === resource) &&
      isFor(modifier, trait.subject),
  );
  if (!changes) {
    throw new GameFileError(`${label}: ${JSON.stringify(modifier)} changes nothing, because nothing like that has "${attribute}"`);
  }
}

/** What a person gains is only for what they do. */
function checkPersonal(modifiers: Modifier[], label: string, rules: GameRules): void {
  for (const modifier of modifiers) {
    const { attribute, percent, target, resource } = modifier;
    if (attribute !== 'performance' || percent === undefined || target !== undefined || resource !== undefined) {
      throw new GameFileError(`${label} can only have "performance", with a "percent"`);
    }
    checkNames(modifier, label, rules);
  }
}

function checkNames({ attribute, skill }: Modifier, label: string, { attributeTypes, skills }: GameRules): void {
  const attributes = [...BUILT_IN_ATTRIBUTES, ...attributeTypes.map(({ id }) => id)];
  if (!attributes.includes(attribute)) {
    throw new GameFileError(`${label} has the unknown attribute "${attribute}". It can be: ${attributes.join(', ')}`);
  }
  if (skill === undefined) return;
  if (attribute !== 'performance') throw new GameFileError(`${label}: only "performance" can have a "skill"`);
  if (!skills.skills.some(({ id }) => id === skill)) throw new GameFileError(`${label} has the unknown skill "${skill}"`);
}

function listTraits({ buildingTypes, itemTypes, researchTypes, trainingTypes }: GameRules): Trait[] {
  const one = (attribute: BuiltInAttribute, subject: Subject): Trait => ({ attribute, subject });
  const each = (attribute: BuiltInAttribute, subject: Subject, amounts: Amounts): Trait[] =>
    Object.keys(amounts).map((resource) => ({ attribute, subject, resource }));
  const own = (attributes: Attributes, subject: Subject): Trait[] =>
    Object.keys(attributes).map((attribute) => ({ attribute, subject }));
  return [
    ...buildingTypes.flatMap(({ id, tags, levels, storage, work, attributes }) => {
      const subject = { building: id, tags };
      return [
        one('performance', subject),
        one('buildTime', subject),
        ...levels.flatMap(({ cost }) => each('buildCost', subject, cost)),
        ...each('storage', subject, storage),
        ...(work ? [one('maxWorkers', subject), { ...one('production', subject), resource: work.produces }] : []),
        ...own(attributes, subject),
      ];
    }),
    ...itemTypes.flatMap(({ id, tags, madeAt, cost, attributes }) => {
      const making = { item: id, building: madeAt, tags };
      return [one('craftTime', making), ...each('craftCost', making, cost), ...own(attributes, { item: id, tags })];
    }),
    ...researchTypes.flatMap(({ id, studiedAt, cost }) => {
      const subject = { research: id, building: studiedAt, tags: [] };
      return [one('researchTime', subject), ...each('researchCost', subject, cost)];
    }),
    ...trainingTypes.flatMap(({ id, taughtAt, cost }) => {
      const subject = { training: id, building: taughtAt, tags: [] };
      return [one('trainingTime', subject), one('trainingPlaces', subject), ...each('trainingCost', subject, cost)];
    }),
  ];
}
