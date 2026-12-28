// Lists content still marked "placeholder". Exits 1 if any remain, which stops
// the deploy workflow from publishing fake papers or contact details.
import { readdirSync, readFileSync } from 'node:fs';
const left = readdirSync('src/content', { recursive: true })
  .filter((f) => /\.(md|json)$/.test(f))
  .filter((f) => /^\s*placeholder:\s*true|"placeholder":\s*true/m.test(readFileSync(`src/content/${f}`, 'utf8')));
if (left.length) {
  console.log(`Placeholder content remains in ${left.length} file(s):\n` + left.map((f) => `  src/content/${f}`).join('\n'));
  process.exit(1);
}
console.log('No placeholder content left.');
