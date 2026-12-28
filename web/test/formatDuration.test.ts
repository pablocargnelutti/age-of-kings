import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDuration } from '../src/ui/shared/formatDuration.ts';

test('writes the two biggest parts of a time', () => {
  const written = [0, 0.2, 59, 60, 90, 3600, 3661, 187_200, 86_399].map(formatDuration);
  assert.deepEqual(written, ['0 s', '1 s', '59 s', '1 min', '1 min 30 s', '1 h', '1 h 1 min', '2 d 4 h', '23 h 59 min']);
});
