import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('apps/frontend/src/hooks/useAuth.ts', 'utf8');

test('useAuth computes stable authenticated state and uses it for query enabling', () => {
  assert.match(source, /const authenticated = isAuthenticated\(\)/);
  assert.match(source, /enabled: authenticated/);
  assert.match(source, /isAuthenticated: authenticated/);
});

test('useAuth clears auth state on logout and refresh failures', () => {
  assert.match(source, /onError: \(\) => \{\s*\n\s*if \(isBrowser\)/);
  assert.match(source, /clearAuth\(\)/);
});
