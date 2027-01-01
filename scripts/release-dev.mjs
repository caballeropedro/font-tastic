// Publishes a dev build of @font-tastic/core, @font-tastic/ui and @font-tastic/devtool from the current branch.
//
//   pnpm release:dev --otp=123456     publish the next dev version
//   pnpm release:dev --dry-run        show what would happen, change nothing
//
// Each branch gets its own npm tag, so several dev versions can live side by side:
//   branch feat/figma  ->  version 0.3.0-feat-figma.N  ->  npm i @font-tastic/devtool@feat-figma
// N is read from npm, so nobody has to remember the last number.
// If a run stops halfway (e.g. the OTP expired after core went out), run it again with a new code:
// it publishes the packages that are missing instead of starting a new version.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const NPM = '/usr/bin/npm';
const CORE = { name: '@font-tastic/core', dir: 'packages/core' };
const UI = { name: '@font-tastic/ui', dir: 'packages/ui' };
const DEVTOOL = { name: '@font-tastic/devtool', dir: 'packages/devtool' };

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const otp = args.find((a) => a.startsWith('--otp='))?.slice(6);

// execSync returns null when the output is inherited
const sh = (cmd, opts = {}) => (execSync(cmd, { encoding: 'utf8', ...opts }) ?? '').trim();
const fail = (msg) => {
  console.error(`\n✖ Dev release blocked: ${msg}\n`);
  process.exit(1);
};
const readPkg = (dir) => JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
const writePkg = (dir, pkg) => writeFileSync(`${dir}/package.json`, JSON.stringify(pkg, null, 2) + '\n');
const publishedVersions = (name) => {
  try {
    return JSON.parse(sh(`${NPM} view ${name} versions --json`, { stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch {
    return [];
  }
};
const latestStable = (name) => sh(`${NPM} view ${name} dist-tags.latest`);

// --- Checks ---------------------------------------------------------------
const branch = sh('git rev-parse --abbrev-ref HEAD');
if (branch === 'main') fail('dev releases come from a feature branch. On main, use `pnpm release`.');
if (sh('git status --porcelain')) fail('you have uncommitted changes. Commit or stash them first.');
if (!dryRun && !otp) fail('pass your authenticator code: pnpm release:dev --otp=123456');

// --- Work out the version -------------------------------------------------
const tag = branch.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
if (['latest', 'next', 'dev'].includes(tag) || /^v?\d/.test(tag)) {
  fail(`branch "${branch}" makes an npm tag ("${tag}") that's reserved or looks like a version. Rename the branch.`);
}

// Base = the next minor after what's live on npm (0.2.1 -> 0.3.0), unless package.json already says higher.
const [maj, min] = latestStable(CORE.name).split('.').map(Number);
const nextMinor = `${maj}.${min + 1}.0`;
const current = readPkg(CORE.dir).version.split('-')[0];
const cmp = (a, b) => a.split('.').map(Number).reduce((r, n, i) => r || n - b.split('.').map(Number)[i], 0);
const base = cmp(current, nextMinor) > 0 ? current : nextMinor;

const prefix = `${base}-${tag}.`;
const highest = (name) =>
  Math.max(-1, ...publishedVersions(name).filter((v) => v.startsWith(prefix)).map((v) => Number(v.slice(prefix.length))));
const coreN = highest(CORE.name);
const uiN = highest(UI.name);
const devtoolN = highest(DEVTOOL.name);
const resuming = coreN > devtoolN; // core went out last time, devtool didn't
const version = `${prefix}${resuming ? coreN : coreN + 1}`;

console.log(`Branch:  ${branch}`);
console.log(`Tag:     ${tag}`);
console.log(`Version: ${version}${resuming ? '  (finishing a release that stopped halfway)' : ''}`);
if (dryRun) {
  console.log(`\nDry run: nothing changed. Install it later with: npm i ${DEVTOOL.name}@${tag}`);
  process.exit(0);
}

// --- Bump, build, commit --------------------------------------------------
const core = readPkg(CORE.dir);
const ui = readPkg(UI.dir);
const devtool = readPkg(DEVTOOL.dir);
core.version = version;
ui.version = version;
devtool.version = version;
ui.dependencies[CORE.name] = version; // exact pin: ^ ranges never match prereleases
devtool.dependencies[CORE.name] = version;
devtool.devDependencies[UI.name] = version;
writePkg(CORE.dir, core);
writePkg(UI.dir, ui);
writePkg(DEVTOOL.dir, devtool);

sh('node scripts/sync-readme.mjs', { stdio: 'inherit' });
sh(`pnpm --filter ${CORE.name} build`, { stdio: 'inherit' });
sh(`pnpm --filter ${DEVTOOL.name} build`, { stdio: 'inherit' });
if (sh('git status --porcelain')) sh(`git commit -qam "chore: dev release ${version}"`);

// --- Publish --------------------------------------------------------------
const publish = (pkg) => {
  console.log(`\nPublishing ${pkg.name}@${version} with tag "${tag}"...`);
  try {
    sh(`${NPM} publish --tag ${tag} --access public --userconfig ../../.npmrc --otp=${otp}`, {
      cwd: pkg.dir,
      stdio: 'inherit',
    });
  } catch {
    fail(`${pkg.name} didn't publish (an expired OTP is the usual cause). Run the same command again with a new code.`);
  }
};
if (!resuming) publish(CORE);
if (!resuming || uiN < coreN) publish(UI);
publish(DEVTOOL);

console.log(`\n✔ Published ${version}. Install it with: npm i ${DEVTOOL.name}@${tag}`);
