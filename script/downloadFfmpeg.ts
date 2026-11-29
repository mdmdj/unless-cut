// Downloads the bundled ffmpeg/ffprobe for a platform into ffmpeg/<platform>-<arch>, see CONTRIBUTING.md
// Usage: node script/downloadFfmpeg.ts darwin-x64|darwin-arm64|linux-x64|linux-arm64|win32-x64|win32-arm64
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { chmod, mkdir, readdir, rename, rm } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { execa } from 'execa';

// Bump these when upgrading FFmpeg. This is also the minimum supported FFmpeg version (see `customFfPath` in src/main/ffmpeg.ts)
const macRelease = '9.0.2-1'; // https://github.com/mifi/ffmpeg-build-script/releases
const windowsLinuxRelease = '9.0-2'; // https://github.com/mifi/ffmpeg-builds/releases (mirrors BtbN's n<branch>-latest builds)

const sha256ByFile: Record<string, string> = {
  'ffmpeg-macos-X64': '9f2b8bca3f66c68227fdc43824eaba5d03fb0fe782caca729511e88a362b2045',
  'ffmpeg-macos-ARM64': 'e27a49cc9f4f008b5b5945664aeb9da35a5513eda5c84ec8590518187c9d057e',
  'ffprobe-macos-X64': '643de71312eeb7bdbf158ae50e55abacbb798f7d2f6527a928a068f0d6eacdbc',
  'ffprobe-macos-ARM64': '43f53d3e29436a1352dc1cc8dc6bfaa4445b053654db653a098c47680d3fab1a',
  'ffmpeg-n9.0-latest-linux64-gpl-shared-9.0.tar.xz': '3ffc4dafa2309adb18f5f598f5e23e84f3d400c1444f2538dcbcfb0d5c60b5ac',
  'ffmpeg-n9.0-latest-linuxarm64-gpl-shared-9.0.tar.xz': '3a459bf09302a6f49a74585704cc8e39d986cbd6fd34587e69a2c9d97d3dcc05',
  'ffmpeg-n9.0-latest-win64-gpl-shared-9.0.zip': '5098ba222eb35d2efd1a7a527f67428abff221b1a9805c1757b0691099312ddb',
  'ffmpeg-n9.0-latest-winarm64-gpl-shared-9.0.zip': '9854a8217d228fc4022eb10ab848c905e603745406a8f230597d5b5a581ca549',
};

const target = process.argv[2];
const btbnTargets: Record<string, string> = { 'linux-x64': 'linux64', 'linux-arm64': 'linuxarm64', 'win32-x64': 'win64', 'win32-arm64': 'winarm64' };
const macArchs: Record<string, string> = { 'darwin-x64': 'X64', 'darwin-arm64': 'ARM64' };
assert.ok(target != null && (Object.hasOwn(btbnTargets, target) || Object.hasOwn(macArchs, target)), `Usage: downloadFfmpeg.ts ${[...Object.keys(macArchs), ...Object.keys(btbnTargets)].join('|')}`);

const dir = join('ffmpeg', target);

async function download(url: string, path: string) {
  console.log('Downloading', url);
  const response = await fetch(url);
  assert.ok(response.ok && response.body != null, `Failed to download ${url}: ${response.status}`);
  const expectedSha256 = sha256ByFile[basename(url)];
  assert.ok(expectedSha256 != null, `No pinned SHA-256 for ${basename(url)}`);

  const hash = createHash('sha256');
  const body = Readable.fromWeb(response.body);
  body.on('data', (chunk: Buffer) => hash.update(chunk));
  await pipeline(body, createWriteStream(path));

  const actualSha256 = hash.digest('hex');
  assert.strictEqual(actualSha256, expectedSha256, `Checksum mismatch for ${basename(url)}`);
}

await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });

let binDir: string;
const macArch = macArchs[target];
if (macArch != null) {
  binDir = dir;
  for (const name of ['ffmpeg', 'ffprobe']) {
    const path = join(dir, name);
    await download(`https://github.com/mifi/ffmpeg-build-script/releases/download/${macRelease}/${name}-macos-${macArch}`, path);
    await chmod(path, 0o755);
  }
} else {
  // the electron-builder config bundles everything in `lib`
  binDir = join(dir, 'lib');
  const branch = windowsLinuxRelease.split('-', 1)[0];
  const isWindows = target.startsWith('win32');
  const name = `ffmpeg-n${branch}-latest-${btbnTargets[target]}-gpl-shared-${branch}`;
  const archiveName = `${name}${isWindows ? '.zip' : '.tar.xz'}`;
  const archive = join(dir, archiveName);
  await download(`https://github.com/mifi/ffmpeg-builds/releases/download/${windowsLinuxRelease}/${archiveName}`, archive);

  // 7z, because tar on Windows may be GNU tar (from Git), which doesn't support zip
  await (isWindows ? execa('7z', ['x', '-y', archive, `-o${dir}`], { stdout: 'ignore' }) : execa('tar', ['-xf', archive, '-C', dir]));

  await mkdir(binDir);
  const extractedBinDir = join(dir, name, 'bin');
  const extractedLibDir = join(dir, name, 'lib');
  // Windows has the dlls next to the exes, Linux has the .so files in lib
  const files = isWindows
    ? (await readdir(extractedBinDir)).filter((file) => /^(ffmpeg\.exe|ffprobe\.exe|.*\.dll)$/.test(file)).map((file) => join(extractedBinDir, file))
    : [join(extractedBinDir, 'ffmpeg'), join(extractedBinDir, 'ffprobe'), ...(await readdir(extractedLibDir)).filter((file) => /^lib.*\.so/.test(file)).map((file) => join(extractedLibDir, file))];
  for (const file of files) await rename(file, join(binDir, basename(file)));
  await rm(join(dir, name), { recursive: true });
  await rm(archive);
}

// Smoke test, if the binaries can run on this machine (on Linux this also checks that their RPATH finds the libs)
if (target === `${process.platform}-${process.arch}`) {
  for (const name of ['ffmpeg', 'ffprobe']) {
    const { stdout } = await execa(join(binDir, process.platform === 'win32' ? `${name}.exe` : name), ['-hide_banner', '-version']);
    console.log(stdout.split('\n', 1)[0]);
  }
}
console.log('Done', binDir);
