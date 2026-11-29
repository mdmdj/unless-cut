// Downloads the pinned mpv sidecar binary for a platform into mpv/<platform>-<arch>.
// Windows x64 first; add other targets here when the sidecar supports them.
//
// Usage: node script/downloadMpv.ts win32-x64
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execa } from 'execa';

// Bump both the release tag and file together, and update the checksum.
const mpvRelease = '20261111'; // https://github.com/shinchiro/mpv-winbuild-cmake/releases
const mpvFile = 'mpv-x86_64-20261111-git-bcde6b93cc.7z';
const mpvSha256 = 'f259b5fd4b5c395617c948a4fadcdf55bba1c5282fb7c13e88626b3f71072baf';

const target = process.argv[2];
assert.strictEqual(target, 'win32-x64', 'Usage: downloadMpv.ts win32-x64');

const dir = join('mpv', target);
const archive = join(dir, mpvFile);
const extracted = join(dir, 'extract');
const url = `https://github.com/shinchiro/mpv-winbuild-cmake/releases/download/${mpvRelease}/${mpvFile}`;

await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });

console.log('Downloading', url);
const response = await fetch(url);
assert.ok(response.ok, `Failed to download ${url}: ${response.status}`);
const data = Buffer.from(await response.arrayBuffer());
const actualSha256 = createHash('sha256').update(data).digest('hex');
assert.strictEqual(actualSha256, mpvSha256, `Checksum mismatch for ${mpvFile}`);
await writeFile(archive, data);

console.log('Extracting', archive);
await execa('7z', ['x', '-y', `-o${extracted}`, archive], { stdout: 'ignore' });

// mpv.exe is the player. d3dcompiler_43.dll is shipped by the mpv build; keep it
// beside mpv.exe in case a dynamically loaded renderer path needs it.
await rename(join(extracted, 'mpv.exe'), join(dir, 'mpv.exe'));
await rename(join(extracted, 'd3dcompiler_43.dll'), join(dir, 'd3dcompiler_43.dll'));
await rm(extracted, { recursive: true, force: true });
await rm(archive);

console.log('Done', join(dir, 'mpv.exe'));
