import fs from 'node:fs';
import path from 'node:path';
import { icons } from 'lucide';

const srcDir = 'src';
const outDir = 'dist';
const read = f => fs.readFileSync(path.join(srcDir, f), 'utf8');

let html = read('app.html');
const css = read('screen.css') + '\n' + read('paper.css');
const jsFiles = [
  'utils.js',
  'tauri-bridge.js',
  'idb.js',
  'editor.js',
  'home.js',
  'preview.js',
  'docx.js',
  'xlsx_export.js',
  'files.js'
];
const js = jsFiles.map(read).join('\n');

const iconNames = [
  'FilePlus2', 'FolderOpen', 'Save', 'Printer', 'ChevronDown', 'FileText',
  'Files', 'FileDown', 'FileSpreadsheet', 'Minus', 'Plus', 'Scan', 'Maximize2',
  'ChevronLeft', 'ChevronRight', 'ListChecks', 'X', 'Minimize2', 'Camera',
  'ImagePlus', 'Building2', 'Landmark', 'ChevronsUpDown', 'ContactRound',
  'MapPin', 'Ellipsis', 'ClipboardPaste', 'Package', 'Handshake', 'Truck',
  'Check', 'Palette', 'SlidersHorizontal', 'BookUser', 'UserPlus', 'Stamp',
  'Image', 'Trash2', 'Search', 'Receipt', 'Boxes', 'History', 'Copy', 'Archive',
  'AlertTriangle', 'Sparkles', 'Home', 'Folder', 'FolderArchive', 'Upload',
  'Paperclip', 'ArrowLeft', 'FileCheck2', 'Clock', 'LayoutGrid', 'Download',
  'Eye', 'FileUp', 'Briefcase', 'Pencil', 'ShieldCheck', 'FolderCog', 'Settings',
  'HardDrive', 'ExternalLink', 'RefreshCw'
];

const missing = iconNames.filter(n => !icons[n]);
if (missing.length) {
  console.error('Missing lucide icons:', missing);
  process.exit(1);
}

const arts = Object.fromEntries(
  iconNames.map(n => [
    n,
    '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
      icons[n].map(([tag, a]) => '<' + tag + ' ' + Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ') + '/>').join('') +
      '</svg>'
  ])
);

const licensePath = path.join('node_modules', 'lucide', 'LICENSE');
const licenseText = fs.existsSync(licensePath)
  ? fs.readFileSync(licensePath, 'utf8').replaceAll('--', '- -')
  : 'ISC License - Lucide Icons';

html = html
  .replace(/\[([A-Za-z0-9]+)\]/g, (s, n) => arts[n] || s)
  .replace('/*CSS*/', () => css)
  .replace('__ART__', () => JSON.stringify(arts))
  .replace('/*JS*/', () => js)
  .replace('</html>', () => `<!--\n${licenseText}\n-->\n</html>`);

// Safety gate: reject any accidental leftover template placeholders or demo references
const forbidden = ['__LOGO__', 'yhLogo'];
const leaked = forbidden.filter(tok => html.includes(tok));
if (leaked.length) {
  console.error('SAFETY GATE FAILED: forbidden placeholder tokens found in dist/index.html:', leaked);
  process.exit(1);
}
if (!/firms:\s*\[\]/.test(html) || !/customers:\s*\[\]/.test(html) || !/catalog:\s*\[\]/.test(html) || !/orders:\s*\[\]/.test(html)) {
  console.error('SAFETY GATE FAILED: initial state arrays must be empty.');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
console.log(`Built dist/index.html (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB) — zero sample data check PASSED.`);
