# mpv sidecar prototype

This branch explores replacing the FFmpeg → MSE preview with an mpv sidecar window.
The sidecar and comparison controls are wired into the editor as a prototype. It
also provides a sync/comparison probe so timecode and frame correspondence can be
validated first.

## Architecture

- Electron remains the controls/timeline owner.
- mpv is a separate process and owns the media clock.
- Electron talks to mpv over JSON IPC (`--input-ipc-server`).
- The sidecar can later be a separate window or embedded as a native child window
  (`--wid`) when controls don't need to be drawn over the video.

The first prototype uses a separate mpv window. Embedding and UI integration are
deliberately deferred until the sync model is proven.

## Sync model

- mpv is the source of truth for `time-pos`. Do not advance a separate JS playback
  clock as the authoritative position.
- While playing, the UI may interpolate between mpv updates for smoothness, but
  must snap back to the next reported `time-pos`.
- When paused, seeking, or stepping, positions must be exact:
  - pause before seeking
  - `seek <t> absolute+exact`
  - wait for `seeking` to become false
  - read `time-pos` only after the seek has settled
- Use a new request ID per seek and ignore stale property updates.
- Every seek/step is a new "settled frame" boundary for the timeline and any
  preview comparison.

## Probe

Requires `mpv` and `ffmpeg` in `PATH` (or `--mpv`/`--ffmpeg`), plus a display for
screenshots. Use `--headless` for time-pos-only tests with `--vo=null`.

```bash
yarn mpv-sync --video path/to/video.mkv --times 0,1.5,10.25 --out dist/mpv-sync
```

For each timestamp the probe:

1. pauses mpv;
2. seeks with `absolute+exact`;
3. waits for the seek to settle;
4. records `time-pos` and the estimated frame number;
5. writes mpv and FFmpeg screenshots;
6. computes a rough mean absolute pixel difference between them.

The console output and `dist/mpv-sync/report.json` include the requested time,
actual `time-pos`, delta, frame number, and pixel difference. The probe exits
non-zero if a timestamp misses `--tolerance` (default 0.05 s).

Pixel difference is only a smoke test: it does not replace a frame-hash/SSIM
comparison or a test of the actual export.

## Editor integration (prototype)

When a video is open, the playback controls live in the top bar next to the track
controls. The `mpv` button starts a separate mpv window at the current playhead;
clicking it again re-syncs mpv to the current playhead. `×` closes the sidecar.
The same group exposes the FFmpeg-assisted playback quality/HDR options, volume and
the playback stream selector, so those controls no longer draw over the video.

The existing editor player stays active. Play/pause and settled seeks are mirrored
one-way from the editor player to mpv; there is no continuous clock correction. That
makes it possible to run both pipelines side by side and watch/listen for drift. The
sidecar is intentionally not the editor clock yet.

If mpv cannot be launched, the app shows an error toast; the editor player is unaffected.

## Vendored binaries

Windows x64 builds use pinned upstream binaries:

- FFmpeg/FFprobe: existing `yarn download-ffmpeg-win32-x64`, from `mifi/ffmpeg-builds`; all pinned archive checksums are verified.
- mpv: `yarn download-mpv-win32-x64`, from the pinned `shinchiro/mpv-winbuild-cmake` release. The script verifies the archive SHA-256 and extracts `mpv.exe` plus `d3dcompiler_43.dll` into `mpv/win32-x64/`.
- `mpv/` is git-ignored. electron-builder copies `mpv/win32-x64/` into the packaged `resources/` directory, next to `ffmpeg.exe`.
- macOS/Linux mpv binaries are not vendored yet; use `MPV_PATH` or the system `mpv` while prototyping.

## Test matrix to build next

- CFR H.264/HEVC/AV1, 10-bit HDR, B-frames
- VFR
- nonzero and negative container `start_time`, edit lists
- rotation metadata
- audio delayed relative to video / multiple audio tracks
- keyframe-cut vs exact-cut export boundaries
- long playback at 0.25×/1×/2×/4×
- seek storms and stale IPC responses
- matching preview frame vs exported first/last frame

## References

- mpv JSON IPC: `--input-ipc-server`, `seek`, `observe_property`, `screenshot-to-file`
- Existing sidecar reference implementation: `subsandwicher` (`electron-ui/src/mpv-ipc.js`, `docs/mpv-preview.md`)
- Window/z-order findings: `subsandwicher/docs/rune-evaluation.md`
