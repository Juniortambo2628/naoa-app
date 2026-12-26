// Copy the traditions' stages to the backend, and every entry to the research
// kit (see src/config/traditionsExport.js).
// Run after editing src/config/traditions.js: npm run traditions:export
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportedTraditionsJson, researchEntriesMarkdown } from '../src/config/traditionsExport.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
for (const [path, content] of [
  ['backend/resources/traditions.json', exportedTraditionsJson()],
  ['docs/research/current-entries.md', researchEntriesMarkdown()],
]) {
  await writeFile(resolve(root, path), content);
  console.log(`Wrote ${path}`);
}
