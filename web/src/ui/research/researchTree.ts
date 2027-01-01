import type { ResearchType } from '../../api/researchApi.ts';
import { arrangeInSteps } from './researchState.ts';

/** Where a research goes in the drawing. Both count from 0, and `row` can be between two rows. */
export interface ResearchNode {
  type: ResearchType;
  column: number;
  row: number;
}

export interface ResearchTree {
  nodes: ResearchNode[];
  /** From what has to be finished before to what comes after it. */
  links: { from: ResearchNode; to: ResearchNode }[];
  columns: number;
  rows: number;
}

/**
 * Places the research as a tree that grows to the right: each step is a column, and everything is beside what it
 * needs. One that needs several goes beside the last of them. What is needed but is not in `types` is left out.
 */
export function arrangeTree(types: ResearchType[]): ResearchTree {
  const known = new Set(types.map(({ id }) => id));
  const neededBy = new Map(types.map(({ id, requires }) => [id, requires.filter((other) => known.has(other))]));
  const steps = arrangeInSteps(types.map((type) => ({ ...type, requires: neededBy.get(type.id)! })));
  const columnOf = new Map(steps.flatMap((step, column) => step.map(({ id }) => [id, column] as const)));

  const children = new Map<string | undefined, ResearchType[]>();
  for (const type of types) {
    const column = columnOf.get(type.id)!;
    const parent = neededBy.get(type.id)!.find((id) => columnOf.get(id) === column - 1);
    children.set(parent, [...(children.get(parent) ?? []), type]);
  }

  const nodes = new Map<string, ResearchNode>();
  let rows = 0;
  const place = (type: ResearchType): number => {
    const childRows = (children.get(type.id) ?? []).map(place);
    const row = childRows.length > 0 ? (childRows[0]! + childRows.at(-1)!) / 2 : rows++;
    nodes.set(type.id, { type, column: columnOf.get(type.id)!, row });
    return row;
  };
  children.get(undefined)?.forEach(place);

  const links = types.flatMap(({ id }) =>
    neededBy.get(id)!.map((other) => ({ from: nodes.get(other)!, to: nodes.get(id)! })),
  );
  return { nodes: types.map(({ id }) => nodes.get(id)!), links, columns: steps.length, rows };
}
