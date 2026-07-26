import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('apps/backend/src/shared/guards/permission.guard.ts', 'utf8');

test('permission decorator uses nest metadata API', () => {
  assert.match(source, /SetMetadata\('permissions', permissions\)/);
});

test('permission guard resolves metadata from handler and class', () => {
  assert.match(source, /getAllAndOverride<string\[\]>/);
  assert.match(source, /\[context\.getHandler\(\), context\.getClass\(\)\]/);
});
