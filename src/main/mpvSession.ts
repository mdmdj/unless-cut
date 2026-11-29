/* eslint-disable unicorn/prefer-event-target -- Node EventEmitter is the natural fit for the mpv IPC event stream */
/* eslint-disable unicorn-js/consistent-class-member-order -- keep the public playback API together */

// Minimal mpv JSON IPC client for the UnlessCut sidecar prototype.
//
// mpv owns the media clock. This wrapper deliberately waits for seek settling before
// reporting a position, because paused/seeking/stepped positions must be exact.

import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';


export interface MpvSessionOptions {
  /** mpv executable. Defaults to $MPV_PATH or "mpv". */
  mpvPath?: string | undefined,
  /** Attach to an existing window (Windows HWND/Unix XID/macOS NSView), for an embedded player. */
  wid?: string | number | undefined,
  /** Disable video output. Useful for CI/headless timecode tests. */
  headless?: boolean | undefined,
  /** Extra mpv arguments, appended before the file. */
  extraArgs?: string[] | undefined,
}

interface MpvReply {
  request_id?: number,
  error?: string,
  data?: unknown,
  event?: string,
  name?: string,
}

function getIpcPath() {
  const unique = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  if (process.platform === 'win32') return `\\\\.\\pipe\\unlesscut-mpv-${unique}`;
  return path.join(os.tmpdir(), `unlesscut-mpv-${unique}.sock`);
}

const sleep = (ms: number) => new Promise((resolve) => { setTimeout(resolve, ms); });

export class MpvSession extends EventEmitter {
  private readonly options: MpvSessionOptions;

  private readonly ipcPath = getIpcPath();

  private readonly pending = new Map<number, { resolve: (reply: MpvReply) => void, reject: (error: Error) => void }>();

  private child: ChildProcess | undefined;

  private socket: net.Socket | undefined;

  private nextRequestId = 1;

  private lineBuffer = '';

  constructor(options: MpvSessionOptions = {}) {
    super();
    this.options = options;
  }

  private async connect(timeoutMs = 8000) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      try {
        this.socket = await new Promise<net.Socket>((resolve, reject) => {
          const socket = net.connect({ path: this.ipcPath }, () => resolve(socket));
          socket.once('error', reject);
        });
        break;
      } catch (err) {
        if (Date.now() > deadline) throw new Error(`Could not connect to mpv IPC at ${this.ipcPath}`, { cause: err });
        await sleep(100);
      }
    }

    this.socket.setEncoding('utf8');
    this.socket.on('data', (data: string) => this.onData(data));
    this.socket.on('error', (err) => this.emit('ipc-error', err));
    this.socket.on('close', () => this.emit('ipc-close'));
  }

  private onData(data: string) {
    this.lineBuffer += data;
    for (;;) {
      const newlineIndex = this.lineBuffer.indexOf('\n');
      if (newlineIndex === -1) return;
      const line = this.lineBuffer.slice(0, newlineIndex);
      this.lineBuffer = this.lineBuffer.slice(newlineIndex + 1);
      if (line.trim() === '') continue;

      let message: MpvReply;
      try {
        message = JSON.parse(line) as MpvReply;
      } catch {
        this.emit('log', `Non-JSON mpv output: ${line}`);
        continue;
      }

      if (message.request_id != null) {
        const pending = this.pending.get(message.request_id);
        if (pending != null) {
          this.pending.delete(message.request_id);
          if (message.error == null || message.error === 'success') pending.resolve(message);
          else pending.reject(new Error(`mpv command failed: ${message.error}`));
          continue;
        }
      }

      if (message.event === 'property-change' && message.name != null) {
        this.emit('property-change', message);
      }
      if (message.event != null) this.emit('event', message);
    }
  }

  private rejectPending(error: Error) {
    for (const { reject } of this.pending.values()) reject(error);
    this.pending.clear();
  }

  private async waitForSeekSettled(timeoutMs = 5000) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const seeking = await this.getProperty<boolean>('seeking');
      if (seeking !== true) return;
      if (Date.now() > deadline) throw new Error('Timed out waiting for mpv seek to settle');
      await sleep(10);
    }
  }

  private waitForEvent(eventName: string, timeoutMs = 10_000) {
    return new Promise<void>((resolve, reject) => {
      let timeout: NodeJS.Timeout;
      const handler = (message: MpvReply) => {
        if (message.event !== eventName) return;
        clearTimeout(timeout);
        this.off('event', handler);
        resolve();
      };
      timeout = setTimeout(() => {
        this.off('event', handler);
        reject(new Error(`Timed out waiting for mpv event: ${eventName}`));
      }, timeoutMs);
      this.on('event', handler);
    });
  }

  async launch() {
    if (this.child != null) throw new Error('mpv is already running');
    const mpvPath = this.options.mpvPath ?? process.env['MPV_PATH'] ?? (process.platform === 'win32' ? 'mpv.exe' : 'mpv');

    const args = [
      '--no-config',
      `--input-ipc-server=${this.ipcPath}`,
      '--idle=yes',
      '--keep-open=always',
      '--pause=yes',
      '--force-window=yes',
      '--no-osc',
      '--osd-level=0',
      '--input-default-bindings=no',
      '--window-dragging=no',
      '--screenshot-sw=yes',
      ...(this.options.headless ? ['--vo=null'] : ['--vo=gpu-next', '--hwdec=auto-safe']),
      ...(this.options.wid != null ? [`--wid=${this.options.wid}`] : []),
      ...(this.options.extraArgs ?? []),
    ];

    const child = spawn(mpvPath, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    this.child = child;
    child.stdout?.on('data', (data: Buffer) => this.emit('stdout', data.toString()));
    child.stderr?.on('data', (data: Buffer) => this.emit('stderr', data.toString()));
    child.on('exit', (code, signal) => {
      this.emit('exit', { code, signal });
      this.rejectPending(new Error(`mpv exited (code=${code ?? 'null'}, signal=${signal ?? 'null'})`));
    });
    const spawnError = new Promise<never>((_resolve, reject) => {
      child.once('error', (err) => reject(new Error(`Could not launch mpv (${mpvPath})`, { cause: err })));
    });

    try {
      await Promise.race([this.connect(), spawnError]);
    } catch (err) {
      child.kill();
      throw err;
    }
    return this;
  }

  command(command: (string | number | boolean)[]) {
    if (this.socket == null) return Promise.reject(new Error('mpv IPC is not connected'));
    const requestId = this.nextRequestId;
    this.nextRequestId += 1;
    return new Promise<MpvReply>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`mpv command timed out: ${JSON.stringify(command)}`));
      }, 10_000);
      const finish = (reply: MpvReply) => {
        clearTimeout(timeout);
        resolve(reply);
      };
      const fail = (error: Error) => {
        clearTimeout(timeout);
        reject(error);
      };
      this.pending.set(requestId, { resolve: finish, reject: fail });
      this.socket!.write(`${JSON.stringify({ command, request_id: requestId })}\n`, (err) => {
        if (err != null) {
          this.pending.delete(requestId);
          fail(err);
        }
      });
    });
  }

  async load(filePath: string) {
    const loaded = this.waitForEvent('file-loaded');
    await this.command(['loadfile', filePath, 'replace']);
    await loaded;
    await this.setProperty('pause', true);
  }

  async setProperty(name: string, value: string | number | boolean) {
    await this.command(['set_property', name, value]);
  }

  async getProperty<T = unknown>(name: string): Promise<T | null> {
    const reply = await this.command(['get_property', name]);
    return (reply.data as T | undefined) ?? null;
  }

  async play() {
    await this.setProperty('pause', false);
  }

  async pause() {
    await this.setProperty('pause', true);
  }

  async setSpeed(speed: number) {
    await this.setProperty('speed', speed);
  }

  async setAudioTrack(id: string | number) {
    await this.setProperty('aid', id);
  }

  // Seek and wait until mpv has settled, so the reported frame/position is exact.
  async seekExact(seconds: number) {
    await this.setProperty('pause', true);
    await this.command(['seek', seconds, 'absolute+exact']);
    await this.waitForSeekSettled();
    return this.getTimePos();
  }

  async stepFrame(direction: 1 | -1 = 1) {
    await this.command([direction === 1 ? 'frame-step' : 'frame-back-step']);
    await this.waitForSeekSettled();
    return this.getTimePos();
  }

  async getTimePos() {
    return this.getProperty<number>('time-pos');
  }

  async getDuration() {
    return this.getProperty<number>('duration');
  }

  // Ask mpv to write the current decoded frame (or window) to a file.
  async screenshot(filePath: string, mode: 'video' | 'subtitles' | 'window' = 'video') {
    await this.command(['screenshot-to-file', filePath, mode]);
  }

  // Observe `time-pos`. mpv emits these continuously while playing; consumers should
  // snap exact positions after seeks and may interpolate between updates only while playing.
  async observeTimePos() {
    await this.command(['observe_property', 1, 'time-pos']);
  }

  async quit() {
    if (this.socket != null) {
      try {
        await this.command(['quit']);
      } catch {
        // The command often closes the socket before the reply arrives.
      }
      this.socket.destroy();
      this.socket = undefined;
    }
    if (this.child != null && !this.child.killed) this.child.kill();
    this.child = undefined;
    if (process.platform !== 'win32') {
      try {
        await import('node:fs/promises').then(({ unlink }) => unlink(this.ipcPath));
      } catch {
        // already gone
      }
    }
  }
}
