# Fork notes

**UnlessCut** is an unofficial fork of [LosslessCut](https://github.com/mifi/lossless-cut) by Mikael Finstad.
It is not affiliated with, endorsed by, or supported by the LosslessCut author. The official project is at
<https://losslesscut.app> and <https://github.com/mifi/lossless-cut>.

## Provenance

- Forked from `mifi/lossless-cut` at commit [`a30b0539`](https://github.com/mifi/lossless-cut/commit/a30b0539) on 2026-11-29.
- Rebranded and modified by Michael DeMarti on 2026-11-29 and later.
- UnlessCut does not publish binaries or app-store releases yet.

## Changes in this fork

- Frame-accurate (hybrid) cutting presets, with a per-segment preview of what will be re-encoded.
- Maximize-compatibility mode and automatic smart-cut fallbacks.
- CRF-based re-encode quality (high by default), with bitrate as a fallback.
- Correct clipping and re-timing of text subtitles when cutting and merging.
- HDR preview passthrough for FFmpeg-assisted playback, using 10-bit HEVC/AV1 when supported (experimental, Windows first), with an HDR/SDR toggle.
- Fixes for smart-cut join frame loss and B-frame tail overshoot.
- Rebranding: app name and identifiers (`dj.mdm.unlesscut`), icon references, links, About panel, and translated UI strings.
- Release automation, app-store targets, and the upstream website/publishing workflows are disabled. Local packaging is available via `yarn pack-win`.
- The app no longer fetches the upstream promotional config from `mifi.no`, and update checks are disabled until this fork publishes releases.

## Versioning

Versions are `<upstream version>-u<fork major>.<fork minor>[.<fork patch>]`, e.g. `3.70.3-u1.0`.
The fork minor bumps by default; major bumps are explicit. See the commands in [README.md](./README.md#versioning).
Artifact filenames include the full version.

## Notices

UnlessCut is based on LosslessCut, Copyright © 2016-2026 Mikael Finstad and contributors.
Changes for UnlessCut are Copyright © 2026 Michael DeMarti.

UnlessCut is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
License as published by the Free Software Foundation, version 2 only. See [LICENSE](./LICENSE).

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied
warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

Modified files are marked by the git history of this repository, which records the changes and their dates.
