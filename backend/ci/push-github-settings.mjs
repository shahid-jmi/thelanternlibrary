// Copies a local .lambda-params.<stage>.yaml into GitHub as one Actions secret
// or variable per setting (DEV_MONGO_URI, PROD_MONGO_URI, ...), using the
// GitHub CLI. Values go to gh on stdin, never on the command line, and are
// never printed. An empty value deletes the GitHub entry (feature off).
//
//   node ci/push-github-settings.mjs dev     (needs `gh auth login` first)
//   node ci/push-github-settings.mjs prod
//
// After this, GitHub is where settings live: you can delete the local file.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SETTINGS, prefixFor } from './settings.mjs';

const REPO = 'shahid-jmi/thelanternlibrary';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// The params file is flat `Key: value` lines; values may be single-quoted
// ('' escapes a quote) and followed by a # comment.
export const parseParams = (text) => {
  const values = {};
  for (const line of text.split('\n')) {
    const match = /^([A-Za-z0-9]+):\s*(?:'((?:[^']|'')*)'|([^#'\s][^#]*?))?\s*(?:#.*)?$/.exec(line);
    if (!match) continue;
    const [, key, quoted, bare] = match;
    values[key] = quoted !== undefined ? quoted.replace(/''/g, "'") : (bare ?? '').trim();
  }
  return values;
};

const gh = (args, input) =>
  execFileSync('gh', [...args, '--repo', REPO], {
    input,
    stdio: ['pipe', 'ignore', 'pipe'],
  });

const main = () => {
  const stage = process.argv[2];
  const prefix = prefixFor(stage);
  const file = path.join(root, `.lambda-params.${stage}.yaml`);
  const values = parseParams(readFileSync(file, 'utf8'));
  const unknown = Object.keys(values).filter((key) => !SETTINGS.some((s) => s.param === key));
  if (unknown.length > 0)
    console.warn(`Ignoring settings not deployed by CI: ${unknown.join(', ')}`);

  for (const { param, name, secret } of SETTINGS) {
    const key = `${prefix}_${name}`;
    const kind = secret ? 'secret' : 'variable';
    const value = values[param] ?? '';
    if (value) {
      gh([kind, 'set', key], value);
      console.log(`set     ${kind.padEnd(8)} ${key}`);
    } else {
      try {
        gh([kind, 'delete', key]);
        console.log(`removed ${kind.padEnd(8)} ${key} (empty)`);
      } catch {
        console.log(`skipped ${kind.padEnd(8)} ${key} (empty)`);
      }
    }
  }
  console.log(`\nDone. Redeploy with Actions -> Backend deploy -> Run workflow.`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
