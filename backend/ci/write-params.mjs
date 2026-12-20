// Builds .lambda-params.<stage>.yaml from GitHub's per-setting secrets and
// variables, for scripts/deploy-lambda.sh. Run by the workflow as:
//   ALL_SECRETS='${{ toJSON(secrets) }}' ALL_VARS='${{ toJSON(vars) }}' node ci/write-params.mjs <stage>
// Prints setting names only, never values. An unset entry is written as ''
// (that feature off); a missing required one stops the deploy.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SETTINGS, prefixFor, yamlQuote } from './settings.mjs';

const stage = process.argv[2];
const prefix = prefixFor(stage);
const secrets = JSON.parse(process.env.ALL_SECRETS || '{}');
const vars = JSON.parse(process.env.ALL_VARS || '{}');

const problems = [];
const empty = [];
const lines = [`# Written by ci/write-params.mjs for ${stage}; not committed.`];

for (const { param, name, secret, required } of SETTINGS) {
  const key = `${prefix}_${name}`;
  const store = secret ? secrets : vars;
  const other = secret ? vars : secrets;
  const value = store[key] ?? '';

  if (!value && other[key]) {
    problems.push(
      `${key} is saved as a ${secret ? 'variable' : 'secret'}; save it as a ${secret ? 'secret' : 'variable'} instead.`
    );
    continue;
  }
  if (/[\r\n]/.test(value)) {
    problems.push(`${key} contains a line break; it must be a single line.`);
    continue;
  }
  if (!value) {
    if (required) problems.push(`${key} is required but not set.`);
    else empty.push(key);
  }
  lines.push(`${param}: ${yamlQuote(value)}`);
}

if (problems.length > 0) {
  console.error(`Cannot deploy ${stage}:\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, `.lambda-params.${stage}.yaml`);
writeFileSync(file, `${lines.join('\n')}\n`, { mode: 0o600 });

console.log(`Wrote ${SETTINGS.length} settings for ${stage}.`);
if (empty.length > 0) console.log(`Not set (feature off): ${empty.join(', ')}`);
