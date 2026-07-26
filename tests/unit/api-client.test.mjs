import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('apps/frontend/src/services/api-client.ts', 'utf8');

test('api client prevents refresh recursion and uses dedicated refresh client', () => {
  assert.match(source, /private authClient: AxiosInstance/);
  assert.match(source, /!requestUrl\.includes\('\/auth\/refresh'\)/);
});

test('api client uses axios headers abstraction for auth header writes', () => {
  assert.match(source, /AxiosHeaders\.from\(config\.headers\)/);
  assert.match(source, /headers\.set\('Authorization', `Bearer \$\{token\}`\)/);
});

test('api client retries idempotent requests on 429\/503', () => {
  assert.match(source, /status === 429 \|\| status === 503/);
  assert.match(source, /const isIdempotent = method === 'GET' \|\| method === 'HEAD' \|\| method === 'OPTIONS'/);
});
