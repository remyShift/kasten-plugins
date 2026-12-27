import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hashOfFiles } from '../scripts/check-entries.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = `${root}.cache-e2e`;
const tabs = {
  timetable: { tabLabel: 'Ma semaine', folder: 'Planning' },
  tracking: { tabLabel: 'Tracking', folder: 'Projects/Job search' },
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(`${root}e2e/vault`, `${out}/vault`, { recursive: true });
for (const id of Object.keys(tabs))
  cpSync(`${root}plugins/${id}/dist`, `${out}/data/plugins/${id}`, { recursive: true });

const plugins = Object.fromEntries(
  Object.entries(tabs).map(([id, tab]) => [id, { ...tab, hash: hashOfFiles(filesOf(`${out}/data/plugins/${id}`)) }]),
);
const config = {
  vaultDir: `${out}/vault`,
  projects: { pinned: [{ label: 'Job search', folder: 'Projects/Job search' }] },
  plugins,
};
writeFileSync(`${out}/config.json`, JSON.stringify(config, null, 2));

function filesOf(folder) {
  const entries = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const paths = entries.map((entry) => `${entry.parentPath}/${entry.name}`.slice(folder.length + 1));
  return new Map(paths.map((path) => [path, readFileSync(`${folder}/${path}`)]));
}
