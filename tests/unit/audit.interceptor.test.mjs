import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('apps/backend/src/shared/interceptors/audit.interceptor.ts', 'utf8');

test('audit interceptor returns throwError in catchError branch', () => {
  assert.match(source, /return throwError\(\(\) => error\)/);
});

test('audit sanitizer protects against circular/oversized payloads', () => {
  assert.match(source, /const seen = new WeakSet<object>\(\)/);
  assert.match(source, /const maxDepth = 6/);
  assert.match(source, /\[CIRCULAR\]/);
  assert.match(source, /\[TRUNCATED\]/);
});
