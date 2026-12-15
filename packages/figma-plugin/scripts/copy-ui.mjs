// Copies the plugin panel (plain HTML, no build step) next to the bundled code.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'dist'), { recursive: true });
copyFileSync(join(root, 'src/ui.html'), join(root, 'dist/ui.html'));
console.log('Copied src/ui.html -> dist/ui.html');
