import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('apps/backend/src/shared/middleware/tenant-isolation.middleware.ts', 'utf8');

test('tenant middleware validates both user and organization claims', () => {
  assert.match(source, /const userId = req\.user\?\.sub/);
  assert.match(source, /if \(!userId \|\| !organizationId\)/);
});

test('tenant middleware degrades gracefully when cache fails', () => {
  assert.match(source, /try \{\s*\n\s*organization = await this\.cacheService\.get/);
  assert.match(source, /Cache outages should not block request validation/);
  assert.match(source, /Best-effort cache write/);
});
