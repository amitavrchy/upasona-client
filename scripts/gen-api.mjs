// pnpm gen:api: reads the backend's OpenAPI document (URL or file path in OPENAPI_SOURCE)
// and generates request types in src/generated/api.d.ts. The API publishes request schemas
// (bodies, params, queries); response types are declared next to the screens that use them.
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const source = process.env.OPENAPI_SOURCE ?? '../upasona-backend/docs/openapi.json';
const text = /^https?:/.test(source) ? await (await fetch(source)).text() : await readFile(source, 'utf8');
const doc = JSON.parse(text);
const dir = await mkdtemp(join(tmpdir(), 'upasona-openapi-'));
const file = join(dir, 'openapi.json');
await writeFile(file, JSON.stringify(doc));
try {
  // Run the CLI through node so it also works on Windows (node_modules/.bin holds shell shims there).
  execFileSync(process.execPath, ['node_modules/openapi-typescript/bin/cli.js', file, '-o', 'src/generated/api.d.ts'], { stdio: 'inherit' });
} finally {
  await rm(dir, { recursive: true, force: true });
}
console.log(`OpenAPI: ${Object.keys(doc.paths).length} paths from ${source}`);
