import type { CitiesSummary } from '../../api/cityApi.ts';
import type { Attributes, Modifier } from '../../api/modifierApi.ts';
import { nameOf } from '../shared/names.ts';

type Names = Pick<
  CitiesSummary,
  'buildingTypes' | 'itemTypes' | 'researchTypes' | 'trainingTypes' | 'resources' | 'attributeTypes'
> & { skillRules: Pick<CitiesSummary['skillRules'], 'skills'> };

/** What a modifier changes, such as “+20 % food made (Farm)”. */
export function describeModifier(modifier: Modifier, world: Names): string {
  const { percent, amount = 0, target = {}, scope } = modifier;
  const change = percent === undefined ? `${signOf(amount)}${Math.abs(amount)}` : formatPercent(percent);
  const { building, item, research, training, tag } = target;
  const names = [
    building !== undefined && nameOf(world.buildingTypes, building),
    item !== undefined && nameOf(world.itemTypes, item),
    research !== undefined && nameOf(world.researchTypes, research),
    training !== undefined && nameOf(world.trainingTypes, training),
    tag,
  ].filter((name) => typeof name === 'string');
  if (names.length === 0 && scope === 'city') names.push('whole city');
  const place = names.length > 0 ? ` (${names.join(', ')})` : '';
  return `${change} ${describeAttribute(modifier, world)}${place}`;
}

/** The change in the only thing that people gain: how much they do. Such as “+20 %”, or nothing if there is none. */
export function describePerformance(modifiers: Modifier[]): string | undefined {
  const total = modifiers.reduce((sum, { percent = 0 }) => sum + percent, 0);
  return total === 0 ? undefined : formatPercent(total);
}

/** The attributes of a building or an item, such as “Defense: 55”. */
export function describeAttributes(attributes: Attributes, { attributeTypes }: Pick<Names, 'attributeTypes'>): string[] {
  return Object.entries(attributes).map(([id, value]) => `${nameOf(attributeTypes, id)}: ${value}`);
}

function describeAttribute({ attribute, resource, skill }: Modifier, world: Names): string {
  const thing = resource === undefined ? undefined : nameOf(world.resources, resource).toLowerCase();
  const price = thing ? `${thing} cost` : 'cost';
  switch (attribute) {
    case 'production':
      return thing ? `${thing} made` : 'production';
    case 'storage':
      return thing ? `room for ${thing}` : 'room to store';
    case 'maxWorkers':
      return 'workers at most';
    case 'buildCost':
      return `${price} to build`;
    case 'buildTime':
      return 'construction time';
    case 'craftCost':
      return `${price} of making items`;
    case 'craftTime':
      return 'time to make items';
    case 'researchCost':
      return `${price} of research`;
    case 'researchTime':
      return 'research time';
    case 'trainingCost':
      return `${price} of training`;
    case 'trainingTime':
      return 'training time';
    case 'trainingPlaces':
      return 'places in each training';
    case 'performance':
      return skill === undefined ? 'in every skill' : nameOf(world.skillRules.skills, skill);
    default:
      return nameOf(world.attributeTypes, attribute);
  }
}

function formatPercent(percent: number): string {
  return `${signOf(percent)}${Math.abs(percent)} %`;
}

function signOf(value: number): string {
  return value < 0 ? '−' : '+';
}
