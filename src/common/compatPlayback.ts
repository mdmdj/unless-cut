import type { FFprobeStream } from './ffprobe.js';


export type CompatVideoEncoder = 'libx264' | 'libx265' | 'libsvtav1';

export type HdrPlaybackMode = 'passthrough' | 'toneMap';

export type HdrPreviewMode = 'hdr' | 'sdr';

export interface CompatVideoCodec {
  encoder: CompatVideoEncoder,
  mseCodec: string,
  hdr: boolean,
}

// Windows-first: prefer the source codec when Chromium reports an MSE decoder for it,
// otherwise try the other 10-bit HDR codec. These strings describe Main10 HEVC and
// 10-bit AV1; the actual stream is encoded to match.
const hdrCandidates = [
  { sourceCodec: 'hevc', encoder: 'libx265' as const, mseCodec: 'hvc1.2.4.L153.B0' },
  { sourceCodec: 'av1', encoder: 'libsvtav1' as const, mseCodec: 'av01.0.08M.10' },
];

export function getHdrCompatVideoCodec({
  videoStream,
  hasAudio,
  isTypeSupported,
}: {
  videoStream: Pick<FFprobeStream, 'codec_name'>,
  hasAudio: boolean,
  isTypeSupported: (mimeType: string) => boolean,
}): CompatVideoCodec | undefined {
  const candidates = hdrCandidates.toSorted((a, b) => (
    Number(b.sourceCodec === videoStream.codec_name) - Number(a.sourceCodec === videoStream.codec_name)
  ));

  for (const candidate of candidates) {
    const codecs = [candidate.mseCodec, ...(hasAudio ? ['mp4a.40.2'] : [])].join(', ');
    const mimeType = `video/mp4; codecs="${codecs}"`;
    if (isTypeSupported(mimeType)) {
      return { encoder: candidate.encoder, mseCodec: candidate.mseCodec, hdr: true };
    }
  }

  return undefined;
}
