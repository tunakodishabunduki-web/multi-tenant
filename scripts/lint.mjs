import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const targetFiles = [
  'apps/backend/src/core/auth/auth.service.ts',
  'apps/backend/src/core/organizations/entities/organization.entity.ts',
  'apps/backend/src/shared/guards/permission.guard.ts',
  'apps/backend/src/shared/interceptors/audit.interceptor.ts',
  'apps/backend/src/shared/middleware/tenant-isolation.middleware.ts',
  'apps/frontend/src/services/api-client.ts',
  'apps/frontend/src/hooks/useAuth.ts'
];

const blockedPatterns = [
  { pattern: /\beval\s*\(/, message: 'Disallow eval() usage' },
  { pattern: /new Function\s*\(/, message: 'Disallow Function constructor usage' },
  { pattern: /Access-Control-Allow-Origin['"`]\s*:\s*['"`]\*['"`]/, message: 'Disallow wildcard CORS headers in code' },
  { pattern: /process\.env\.[A-Z0-9_]+\s*\|\|\s*['"`]localhost/, message: 'Disallow localhost fallback for backend secrets/config' }
];

let failed = false;

for (const relativePath of targetFiles) {
  const absolutePath = resolve(process.cwd(), relativePath);
  if (!existsSync(absolutePath)) {
    console.error(`[lint] Missing required file: ${relativePath}`);
    failed = true;
    continue;
  }

  const content = readFileSync(absolutePath, 'utf8');
  for (const rule of blockedPatterns) {
    if (rule.pattern.test(content)) {
      console.error(`[lint] ${rule.message} in ${relativePath}`);
      failed = true;
    }
  }
}

if (failed) {
  process.exitCode = 1;
} else {
  console.log('[lint] OK');
}
