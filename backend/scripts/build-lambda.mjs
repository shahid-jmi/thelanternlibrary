// Bundles the API and jobs Lambdas with esbuild into one directory:
//
//   lambda.mjs, jobs.mjs        the bundled code (handlers lambda.handler, jobs.handler)
//   assets/                     fonts and logo for PDF receipts
//   node_modules/               only the packages that read their own files
//                               from disk or ship native code, installed for
//                               Linux arm64 (the Lambda architecture)
//
// Usage: node scripts/build-lambda.mjs <out dir> [--host]
//   --host  skip the Linux install and resolve those packages from
//           backend/node_modules instead (for a local smoke test only).
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(process.argv[2] ?? path.join(root, '.lambda-build'));
const hostOnly = process.argv.includes('--host');

// sharp, argon2: native binaries (argon2 ships its Linux arm64 build inside
// the package). pdfkit: reads its .afm font metrics from __dirname.
// swagger-ui-express: serves swagger-ui-dist's files from disk.
const EXTERNAL = ['sharp', 'argon2', 'pdfkit', 'swagger-ui-express'];

const installedVersion = (name) =>
  JSON.parse(readFileSync(path.join(root, 'node_modules', name, 'package.json'), 'utf8')).version;

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: {
    lambda: path.join(root, 'src/lambda.ts'),
    jobs: path.join(root, 'src/jobs.ts'),
  },
  outdir: outDir,
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  splitting: false,
  minify: true,
  sourcemap: false,
  legalComments: 'none',
  external: [...EXTERNAL, 'pino-pretty'],
  // CommonJS dependencies inside an ES module bundle still call require()
  // and use __dirname.
  banner: {
    js: [
      "import { createRequire as __createRequire } from 'node:module';",
      "import { fileURLToPath as __fileURLToPath } from 'node:url';",
      "import { dirname as __pathDirname } from 'node:path';",
      'const require = __createRequire(import.meta.url);',
      'const __filename = __fileURLToPath(import.meta.url);',
      'const __dirname = __pathDirname(__filename);',
    ].join('\n'),
  },
  logLevel: 'warning',
});

cpSync(path.join(root, 'assets'), path.join(outDir, 'assets'), { recursive: true });

if (!hostOnly) {
  const pkg = {
    name: 'lantern-lambda',
    private: true,
    type: 'module',
    dependencies: Object.fromEntries(EXTERNAL.map((name) => [name, installedVersion(name)])),
  };
  writeFileSync(path.join(outDir, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
  execFileSync(
    'npm',
    [
      'install',
      '--omit=dev',
      '--os=linux',
      '--cpu=arm64',
      '--libc=glibc',
      '--no-audit',
      '--no-fund',
      '--no-package-lock',
      '--loglevel=error',
    ],
    { cwd: outDir, stdio: 'inherit' }
  );
  // Not needed at run time: sharp's WebAssembly fallback (the Linux binary is
  // there) and source maps.
  rmSync(path.join(outDir, 'node_modules/@img/sharp-wasm32'), { recursive: true, force: true });
  for (const file of readdirSync(path.join(outDir, 'node_modules'), { recursive: true })) {
    if (String(file).endsWith('.map')) rmSync(path.join(outDir, 'node_modules', String(file)));
  }
}

console.log(`Lambda bundle written to ${outDir}`);
