// Prototype sync probe for the mpv sidecar.
//
// For each requested timestamp, seek mpv with absolute+exact, record its reported
// position, and (optionally) compare mpv's paused frame with FFmpeg's frame at the
// same time. This is a development tool, not shipped with the app.
//
// Usage:
//   node script/mpvSyncProbe.ts --video file.mkv --times 0,1.5,10.25
//
// Requires mpv (or MPV_PATH) and ffmpeg in PATH. On Windows, run it from the
// directory containing mpv.exe/ffmpeg.exe, or pass --mpv/--ffmpeg.

import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

import { MpvSession } from '../src/main/mpvSession.ts';


const execFileAsync = promisify(execFile);

function getArg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

const video = getArg('video');
const timesArg = getArg('times');
const outDir = getArg('out') ?? 'dist/mpv-sync';
const mpvPath = getArg('mpv');
const ffmpegPath = getArg('ffmpeg') ?? 'ffmpeg';
const tolerance = Number(getArg('tolerance') ?? '0.05');
const compare = !process.argv.includes('--no-compare');
const headless = process.argv.includes('--headless');

if (video == null || timesArg == null) {
  throw new Error('Usage: node script/mpvSyncProbe.ts --video <file> --times <t1,t2,...> [--out <dir>] [--mpv <path>] [--ffmpeg <path>] [--tolerance <seconds>] [--no-compare] [--headless]');
}

const times = timesArg.split(',').map((value) => Number(value.trim()));
if (times.some((time) => !Number.isFinite(time))) throw new Error(`Invalid --times: ${timesArg}`);

async function compareImages(mpvImagePath: string, ffmpegImagePath: string) {
  const ffmpegMeta = await sharp(ffmpegImagePath).metadata();
  if (ffmpegMeta.width == null || ffmpegMeta.height == null) throw new Error('Could not read FFmpeg frame dimensions');

  const [mpvPixels, ffmpegPixels] = await Promise.all([
    sharp(mpvImagePath).removeAlpha().resize(ffmpegMeta.width, ffmpegMeta.height, { fit: 'fill' }).raw().toBuffer(),
    sharp(ffmpegImagePath).removeAlpha().raw().toBuffer(),
  ]);

  const length = Math.min(mpvPixels.length, ffmpegPixels.length);
  let difference = 0;
  for (let i = 0; i < length; i += 1) difference += Math.abs(mpvPixels[i]! - ffmpegPixels[i]!);
  return length === 0 ? undefined : difference / length;
}

await mkdir(outDir, { recursive: true });
const session = new MpvSession({ mpvPath, headless });
session.on('stderr', (message: string) => {
  if (message.toLowerCase().includes('error')) console.error('[mpv]', message.trim());
});

const results = [];
try {
  await session.launch();
  await session.load(video);

  let index = 0;
  for (const requestedTime of times) {
    const actualTime = await session.seekExact(requestedTime);
    const frameNumber = await session.getProperty('estimated-frame-number');
    const stem = `${String(index).padStart(3, '0')}-${requestedTime.toFixed(3).replace('.', '_')}`;
    const mpvImagePath = path.join(outDir, `${stem}-mpv.png`);
    const ffmpegImagePath = path.join(outDir, `${stem}-ffmpeg.png`);

    let meanAbsDiff: number | undefined;
    let compareError: string | undefined;
    await session.screenshot(mpvImagePath);

    if (compare) {
      try {
        await execFileAsync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-ss', String(requestedTime), '-i', video, '-frames:v', '1', '-y', ffmpegImagePath]);
        meanAbsDiff = await compareImages(mpvImagePath, ffmpegImagePath);
      } catch (err) {
        compareError = err instanceof Error ? err.message : String(err);
      }
    }

    results.push({
      requestedTime,
      actualTime,
      delta: actualTime == null ? undefined : actualTime - requestedTime,
      frameNumber,
      mpvImagePath,
      ffmpegImagePath: compare ? ffmpegImagePath : undefined,
      meanAbsDiff,
      compareError,
    });
    index += 1;
  }
} finally {
  await session.quit();
}

const reportPath = path.join(outDir, 'report.json');
await writeFile(reportPath, `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify({ reportPath, results }, null, 2));

const failures = results.filter((result) => result.actualTime == null || result.delta == null || Math.abs(result.delta) > tolerance);
if (failures.length > 0) {
  console.error(`\n${failures.length} timestamp(s) missed the ${tolerance}s tolerance.`);
  process.exitCode = 1;
}
