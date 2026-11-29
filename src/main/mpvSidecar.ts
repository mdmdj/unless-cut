// Experimental mpv sidecar for comparing the editor preview with an independent player.
//
// The mpv process owns its playback clock. The renderer mirrors seeks/play/pause from
// the existing player into it, but does not continuously chase mpv's position.

// eslint-disable-next-line import-js/no-extraneous-dependencies
import { app, screen } from 'electron';
import { access } from 'node:fs/promises';
import path from 'node:path';

import logger from './logger.js';
import { MpvSession } from './mpvSession.js';


let session: MpvSession | undefined;
let loadedPath: string | undefined;

async function findBundledMpv() {
  const candidates = [
    process.env['MPV_PATH'],
    app.isPackaged ? path.join(process.resourcesPath, process.platform === 'win32' ? 'mpv.exe' : 'mpv') : undefined,
    path.join(app.getAppPath(), 'mpv', `${process.platform}-${process.arch}`, process.platform === 'win32' ? 'mpv.exe' : 'mpv'),
  ].filter((candidate) => candidate != null);

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // try the next path
    }
  }
  return process.platform === 'win32' ? 'mpv.exe' : 'mpv';
}

function getWindowArgs() {
  const { workArea } = screen.getPrimaryDisplay();
  const width = Math.min(960, workArea.width);
  const height = Math.round((width * 9) / 16);
  const x = workArea.x + workArea.width - width - 20;
  const y = workArea.y + 20;
  return [`--geometry=${width}x${height}+${x}+${y}`, '--ontop=yes'];
}

async function ensureSession() {
  if (session != null) return session;
  const mpvPath = await findBundledMpv();
  const nextSession = new MpvSession({ mpvPath, extraArgs: getWindowArgs() });
  nextSession.on('stderr', (message: string) => {
    if (message.toLowerCase().includes('error')) logger.warn('mpv stderr', message.trim());
  });
  nextSession.on('exit', () => {
    if (session === nextSession) {
      session = undefined;
      loadedPath = undefined;
    }
  });
  await nextSession.launch();
  session = nextSession;
  return nextSession;
}

export async function mpvClose() {
  const current = session;
  session = undefined;
  loadedPath = undefined;
  if (current != null) await current.quit();
}

export async function mpvOpen(filePath: string, time: number) {
  try {
    const nextSession = await ensureSession();
    if (loadedPath !== filePath) {
      await nextSession.load(filePath);
      loadedPath = filePath;
    }
    await nextSession.seekExact(time);
    return { ok: true as const };
  } catch (err) {
    logger.error('Failed to open mpv sidecar', err);
    await mpvClose();
    return { ok: false as const, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function mpvSeek(time: number) {
  if (session == null) return;
  try {
    await session.seekExact(time);
  } catch (err) {
    logger.warn('Failed to seek mpv sidecar', err);
  }
}

export async function mpvSetPaused(paused: boolean) {
  if (session == null) return;
  try {
    await session.setProperty('pause', paused);
  } catch (err) {
    logger.warn('Failed to set mpv sidecar pause state', err);
  }
}
