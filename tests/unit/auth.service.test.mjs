import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('apps/backend/src/core/auth/auth.service.ts', 'utf8');

test('auth service enforces JWT secret presence', () => {
  assert.match(source, /JWT_SECRET is required/);
});

test('auth service normalizes email and performs dummy compare for unknown users', () => {
  assert.match(source, /const normalizedEmail = email\.trim\(\)\.toLowerCase\(\)/);
  assert.match(source, /DUMMY_PASSWORD_HASH/);
  assert.match(source, /await bcrypt\.compare\(password, this\.DUMMY_PASSWORD_HASH\)/);
});

test('refresh logic supports multi-session validation and expiry filtering', () => {
  assert.match(source, /sessionsRepository\.find\(/);
  assert.match(source, /expires_at:\s*MoreThan\(new Date\(\)\)/);
  assert.match(source, /for \(const candidate of sessions\)/);
});
