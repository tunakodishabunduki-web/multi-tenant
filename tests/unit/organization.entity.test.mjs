import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('apps/backend/src/core/organizations/entities/organization.entity.ts', 'utf8');

test('organization entity uses constrained enum columns', () => {
  assert.match(source, /type: 'enum'/);
  assert.match(source, /enumName: 'organization_type_enum'/);
  assert.match(source, /enumName: 'organization_status_enum'/);
});
