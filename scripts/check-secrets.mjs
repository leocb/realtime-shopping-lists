import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';

const ALLOWED_ENV_FILES = new Set(['.env.example', '.env.development']);
const TRACKED = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

const SECRET_PATTERNS = [
  { name: 'private key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Google API key', pattern: /AIza[0-9A-Za-z_-]{35}/ },
  { name: 'OpenRouter key', pattern: /sk-or-v1-[a-f0-9]{32,}/ },
  { name: 'GitHub token', pattern: /gh[pousr]_[A-Za-z0-9]{36,}/ },
  { name: 'Google service account', pattern: /"type"\s*:\s*"service_account"/ },
  { name: 'Cloudflare token', pattern: /CLOUDFLARE_API_TOKEN\s*=\s*\S+/ },
];

const violations = [];

for (const file of TRACKED) {
  const base = file.split('/').pop() ?? file;
  if ((base === '.env' || base.startsWith('.env.')) && !ALLOWED_ENV_FILES.has(base)) {
    violations.push(`${file}: environment files must never be tracked`);
    continue;
  }

  if (!existsSync(file)) continue;
  if (statSync(file).size > 2 * 1024 * 1024) continue;
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }

  for (const { name, pattern } of SECRET_PATTERNS) {
    if (pattern.test(content)) violations.push(`${file}: looks like a ${name}`);
  }
}

if (violations.length > 0) {
  console.error('Forbidden secrets or production configuration detected:\n');
  for (const violation of violations) console.error(`  ${violation}`);
  console.error('\nRemove them, rotate the credential and purge it from Git history.');
  process.exit(1);
}

console.log('No tracked secrets or production configuration.');
