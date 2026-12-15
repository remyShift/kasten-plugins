// Runs before the e2e server: a copy of the test vault, and every plugin of this repository as built,
// installed and activated in a Kasten of its own.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hashOfFiles } from '../scripts/check-entries.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = `${root}.cache-e2e`;
/** The tab each plugin gets, as a user would set it in Kasten's settings. */
const tabs = {
  // A folder the vault does not have yet: creating the timetable creates it.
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

/** Each file by its path in the plugin's folder: Kasten activates a plugin only for the hash of these. */
function filesOf(folder) {
  const entries = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const paths = entries.map((entry) => `${entry.parentPath}/${entry.name}`.slice(folder.length + 1));
  return new Map(paths.map((path) => [path, readFileSync(`${folder}/${path}`)]));
}
