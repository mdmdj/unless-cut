# UnlessCut

> [!IMPORTANT]
> **UnlessCut is an unofficial fork of [LosslessCut](https://github.com/mifi/lossless-cut), not the official project.**
> It is not affiliated with, endorsed by, or supported by the LosslessCut author or contributors.
>
> - Official LosslessCut: [losslesscut.app](https://losslesscut.app) · [mifi/lossless-cut](https://github.com/mifi/lossless-cut)
> - This fork: [mdmdj/unless-cut](https://github.com/mdmdj/unless-cut)
> - Report issues with this fork [here](https://github.com/mdmdj/unless-cut/issues), **not** upstream.
> - What changed in this fork: see [FORK.md](./FORK.md).

UnlessCut is an unofficial fork of LosslessCut, the swiss army knife of lossless video/audio editing. The name is a reminder that cutting is lossless **unless** you need frame accuracy, or other conveniences in which case UnlessCut will try to make minimal compromises as needed for your convenience.

This fork focuses on frame-accurate (hybrid) cutting and correct subtitle handling. There are no published binary releases yet; build and run it from source (see [Running from source](#running-from-source)), or make a local Windows zip with `yarn pack-win`.

## What this fork adds

- **Frame-accurate (hybrid) cutting presets**, with a per-segment preview of what will be re-encoded.
- **Maximize-compatibility mode** and automatic smart-cut fallbacks.
- **CRF-based re-encode quality** (high by default), with bitrate as a fallback.
- **Correct text subtitle handling** when cutting and merging: cues are rebuilt from the source, kept if active at a cut point, clipped at cut ends, re-timed for subtitle-only outputs, and shifted when merging.
- **HDR preview**: FFmpeg-assisted playback passes HDR through as 10-bit HEVC/AV1 when the platform supports it (experimental, Windows first), with an HDR/SDR toggle in the player.
- Fixes for smart-cut join frame loss and B-frame tail overshoot.

The rest of the app is LosslessCut. Its [features](https://losslesscut.app/docs/features), [documentation](https://losslesscut.app/docs) and [FAQ](https://losslesscut.app/docs/faq) apply, except where this fork differs as listed above.

## Running from source

Requirements and development setup are documented upstream: see the [upstream CONTRIBUTING.md](https://github.com/mifi/lossless-cut/blob/master/CONTRIBUTING.md). This fork is not intended to receive contributions.

```bash
yarn install
yarn download-ffmpeg-linux-x64   # or the target for your platform
yarn dev
```

`yarn build` builds the app into `out/`. `yarn pack-win` builds a Windows zip into `dist/UnlessCut-<version>-win-x64.zip`; binary releases are not published automatically.

## Versioning

UnlessCut versions as `<upstream version>-u<fork version>`, for example `3.70.3-u1.0`:

- `3.70.3` is the upstream LosslessCut base.
- `u1.0` is UnlessCut's own version. The minor part increments by default; major bumps are explicit.

```bash
yarn bump-fork                  # 3.70.3-u1.0 -> 3.70.3-u1.1
yarn bump-fork --major          # 3.70.3-u1.1 -> 3.70.3-u2.0
yarn bump-fork --patch          # optional hotfix part
yarn bump-fork --upstream 3.71.0  # change the upstream base after merging upstream
yarn check-version              # validate the version in package.json
```

Artifact filenames include the full version, e.g. `UnlessCut-3.70.3-u1.0-win-x64.zip`.

## Staying in sync with upstream

This repository is a fork of [mifi/lossless-cut](https://github.com/mifi/lossless-cut). To sync:

```bash
git remote add upstream https://github.com/mifi/lossless-cut.git   # once
git fetch upstream
git rebase upstream/master
```

Fork-specific changes are kept as separate commits on top of upstream to make this easier. The `.llc` project file format and the `llc` extension are unchanged, so project files remain compatible with LosslessCut.

## Documentation

- Official LosslessCut documentation: [losslesscut.app/docs](https://losslesscut.app/docs)
- Official FAQ: [losslesscut.app/docs/faq](https://losslesscut.app/docs/faq)
- Official troubleshooting: [losslesscut.app/docs/troubleshooting](https://losslesscut.app/docs/troubleshooting)
- This fork's changes: [FORK.md](./FORK.md)
- Contributing policy: [CONTRIBUTING.md](./CONTRIBUTING.md)

The website files in `website/` are intentionally left as a placeholder and are not published.

## License

UnlessCut is distributed under the **GNU General Public License v2.0 only**, the same license as LosslessCut. See [LICENSE](./LICENSE) and [FORK.md](./FORK.md) for the copyright and modification notices.

The original LosslessCut is Copyright © 2016-2026 Mikael Finstad and contributors. This fork's changes are Copyright © 2026 Michael DeMarti.

## Attributions

- [Lottie animation by Chris Gannon](https://lottiefiles.com/7077-magic-flow).
- Thanks to Adi Abinun and [@abdul-alhasany](https://github.com/mifi/lossless-cut/issues/2561) for UI work.
- Thanks to the translators who helped translate the app, and to everyone who supports the upstream project.
