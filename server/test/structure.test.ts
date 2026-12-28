import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

const source = path.join(import.meta.dirname, '../src');

/** What each folder of `src/` can import from the others. `main.ts` and `commands/` can import all of them. */
const ALLOWED_AREAS: Record<string, string[]> = {
  config: [],
  connections: ['game', 'users', 'database'],
  game: ['database'],
  users: ['database'],
  database: [],
};

/** What each folder of a module can import, from its own module or from any other. `database` is the one of `src/`. */
const ALLOWED_LAYERS: Record<string, string[]> = {
  types: ['types'],
  logic: ['logic', 'types'],
  tables: ['tables', 'logic', 'types', 'database'],
  files: ['files', 'types'],
};

/** What does not depend on any module, or is the ground of all of them. */
const FOR_EVERYONE = /^game\/(shared\/|GameError\.ts$|map\/GameMap\.ts$)/;

const files = (await readdir(source, { recursive: true }))
  .map((file) => file.split(path.sep).join('/'))
  .filter((file) => file.endsWith('.ts') && !file.startsWith('database/generated/'));

const imports: { from: string; to: string }[] = [];
for (const from of files) {
  const code = await readFile(path.join(source, from), 'utf8');
  for (const [, target] of code.matchAll(/(?:from|import) '(\.[^']+)'/g)) {
    imports.push({ from, to: path.posix.join(path.posix.dirname(from), target!) });
  }
}

/** For `game/cities/logic/freeStarts.ts`, the module is `cities` and the layer is `logic`. */
function locate(file: string): { module: string; layer: string | undefined } | undefined {
  const [area, module, layer, name] = file.split('/');
  if (area !== 'game' || !layer) return undefined;
  return { module: module!, layer: name ? layer : undefined };
}

function assertNone(found: { from: string; to: string }[], reason: string): void {
  assert.deepEqual(found.map(({ from, to }) => `${from} imports ${to}`), [], reason);
}

test('the parts of the server only use the ones they can', () => {
  const wrong = imports.filter(({ from, to }) => {
    const allowed = ALLOWED_AREAS[from.split('/')[0]!];
    const area = to.split('/')[0]!;
    return allowed && area !== from.split('/')[0] && !allowed.includes(area);
  });
  assertNone(wrong, 'See section 2 of docs/architecture.md');
});

test('a module of the game only has its main file and the known folders', () => {
  const modules = Map.groupBy(
    files.filter((file) => locate(file) && !file.startsWith('game/shared/')),
    (file) => locate(file)!.module,
  );
  assert.ok(modules.size > 0);
  for (const [module, own] of modules) {
    const main = own.filter((file) => !locate(file)!.layer);
    assert.ok(main.length <= 1, `game/${module}/ has several main files: ${main.join(', ')}`);
    const unknown = own.filter((file) => {
      const { layer } = locate(file)!;
      return layer !== undefined && !(layer in ALLOWED_LAYERS);
    });
    assert.deepEqual(unknown, [], 'Each file goes in types/, logic/, tables/ or files/');
  }
});

test('the folders of a module do not use main files, nor the folders above them', () => {
  const wrong = imports.filter(({ from, to }) => {
    const layer = from.startsWith('game/shared/') ? undefined : locate(from)?.layer;
    if (!layer || FOR_EVERYONE.test(to)) return false;
    const target = to.startsWith('database/') ? 'database' : locate(to)?.layer;
    return !target || !ALLOWED_LAYERS[layer]?.includes(target);
  });
  assertNone(wrong, 'See "Cómo es un módulo" in docs/architecture.md');
});

test('the main file of a module does not use the one of another', () => {
  const wrong = imports.filter(({ from, to }) => {
    const [own, other] = [locate(from), locate(to)];
    return own && !own.layer && other && !other.layer && !FOR_EVERYONE.test(to);
  });
  assertNone(wrong, 'What two modules need goes in a folder of one of them');
});
