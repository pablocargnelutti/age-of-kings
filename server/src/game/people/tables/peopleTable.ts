import type { Database } from '../../../database/database.ts';
import type { Person, Task, TaskKind } from '../types/peopleTypes.ts';

/** Everybody who lives in a city, as they were when it was saved. */
export async function findPeople(database: Database, cityId: string): Promise<Person[]> {
  const found = await database.person.findMany({
    where: { cityId },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    include: { experience: true },
  });
  return found.map(({ id, name, tool, experience, task, buildingId, taskSkill, training, taskStartedAt, taskEndsAt }) => ({
    id,
    name,
    tool,
    experience: Object.fromEntries(experience.map(({ skill, minutes }) => [skill, minutes])),
    task:
      task && buildingId && taskStartedAt
        ? { kind: task, buildingId, skill: taskSkill, training, startedAt: taskStartedAt, endsAt: taskEndsAt }
        : null,
  }));
}

export async function insertPeople(database: Database, cityId: string, names: string[]): Promise<void> {
  await database.person.createMany({ data: names.map((name) => ({ cityId, name })) });
}

/** Saves what the people of a city have learned, and frees the ones whose task had ended by then. */
export async function saveExperience(database: Database, cityId: string, people: Person[], countedAt: Date): Promise<void> {
  await database.experienceEntry.deleteMany({ where: { person: { cityId } } });
  await database.experienceEntry.createMany({
    data: people.flatMap(({ id, experience }) =>
      Object.entries(experience).map(([skill, minutes]) => ({ personId: id, skill, minutes })),
    ),
  });
  await database.person.updateMany({ where: { cityId, taskEndsAt: { lte: countedAt } }, data: NO_TASK });
}

/** Puts some people to do something, instead of what they were doing. */
export async function startTask(database: Database, people: Person[], task: Task): Promise<void> {
  const { kind, buildingId, skill, training, startedAt, endsAt } = task;
  await database.person.updateMany({
    where: { id: { in: people.map(({ id }) => id) } },
    data: { task: kind, buildingId, taskSkill: skill, training, taskStartedAt: startedAt, taskEndsAt: endsAt },
  });
}

export async function stopTask(database: Database, people: Person[]): Promise<void> {
  await database.person.updateMany({ where: { id: { in: people.map(({ id }) => id) } }, data: NO_TASK });
}

/** Frees the people of a building, or only the ones who do one kind of thing there. */
export async function stopTasksAt(database: Database, buildingId: string, kind?: TaskKind): Promise<void> {
  await database.person.updateMany({ where: { buildingId, ...(kind && { task: kind }) }, data: NO_TASK });
}

export async function saveTool(database: Database, personId: string, tool: string | null): Promise<void> {
  await database.person.update({ where: { id: personId }, data: { tool } });
}

const NO_TASK = {
  task: null,
  buildingId: null,
  taskSkill: null,
  training: null,
  taskStartedAt: null,
  taskEndsAt: null,
};
