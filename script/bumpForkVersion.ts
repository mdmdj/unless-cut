// Bump UnlessCut's fork version while keeping the upstream base version separate.
//
// Version format: <upstream X.Y.Z>-u<fork major>.<fork minor>[.<fork patch>]
// The fork minor is bumped by default; use --major (or --patch) to control it explicitly.
// The upstream base only changes when you pass --upstream, normally after merging upstream.

import { readFile, writeFile } from 'node:fs/promises';


const packageJsonUrl = new URL('../package.json', import.meta.url);
const versionPattern = /^(?<upstream>\d+\.\d+\.\d+)-u(?<fork>\d+\.\d+(?:\.\d+)?)$/;

interface ForkVersion {
  upstream: string,
  fork: number[],
}

export function parseForkVersion(version: string): ForkVersion {
  const match = versionPattern.exec(version);
  if (match?.groups == null) {
    throw new Error(`Invalid UnlessCut version "${version}". Expected e.g. 3.70.3-u1.0 or 3.70.3-u1.2.3.`);
  }
  return {
    upstream: match.groups['upstream']!,
    fork: match.groups['fork']!.split('.').map(Number),
  };
}

export function formatForkVersion({ upstream, fork }: ForkVersion) {
  return `${upstream}-u${fork.join('.')}`;
}

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const upstreamIndex = args.indexOf('--upstream');
const upstreamArg = upstreamIndex === -1 ? undefined : args[upstreamIndex + 1];
if (upstreamIndex !== -1 && upstreamArg == null) throw new Error('--upstream requires a version, e.g. --upstream 3.71.0.');
const bumpFlags = args.filter((arg) => ['--major', '--minor', '--patch'].includes(arg));
const knownArgs = new Set(['--check', '--major', '--minor', '--patch', '--upstream', upstreamArg].filter((arg) => arg != null));
const unknownArgs = args.filter((arg) => !knownArgs.has(arg));
if (unknownArgs.length > 0) throw new Error(`Unknown argument(s): ${unknownArgs.join(' ')}`);
if (bumpFlags.length > 1) throw new Error('Use only one of --major, --minor or --patch.');
if (upstreamArg != null && !/^\d+\.\d+\.\d+$/.test(upstreamArg)) {
  throw new Error(`Invalid upstream version "${upstreamArg}". Expected three numeric components, e.g. 3.71.0.`);
}

const packageJson = JSON.parse(await readFile(packageJsonUrl, 'utf8')) as { version: string };
const current = parseForkVersion(packageJson.version);

if (checkOnly) {
  console.log(`Valid UnlessCut version: ${packageJson.version}`);
} else {
  const bumpType = bumpFlags[0]?.slice(2) ?? 'minor';
  const upstream = upstreamArg ?? current.upstream;
  const fork = [...current.fork];

  if (bumpType === 'major') {
    fork.splice(0, fork.length, fork[0]! + 1, 0);
  } else if (bumpType === 'minor') {
    fork.splice(0, fork.length, fork[0]!, fork[1]! + 1);
  } else {
    const patch = fork[2] ?? 0;
    fork[2] = patch + 1;
  }

  const nextVersion = formatForkVersion({ upstream, fork });
  packageJson.version = nextVersion;
  await writeFile(packageJsonUrl, `${JSON.stringify(packageJson, null, 2)}\n`);

  console.log(`Bumped ${current.upstream}-u${current.fork.join('.')} -> ${nextVersion}`);
  console.log(`Next: add versions/${nextVersion}.md, then run \`yarn generate-versions\`.`);
}
