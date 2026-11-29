import type { ReencodeQuality } from '../../../common/types';

export type CrfQuality = Exclude<ReencodeQuality, 'bitrate'>;

/** Deliberately biased towards quality: the re-encoded part should be hard to tell apart from the copied part. */
const crfByCodec: Record<string, Record<CrfQuality, number>> = {
  h264: { high: 18, balanced: 23 },
  hevc: { high: 20, balanced: 26 },
  av1: { high: 28, balanced: 32 },
  vp9: { high: 24, balanced: 30 },
};

const crfByEncoder: Record<string, Record<CrfQuality, number>> = {
  libx264: { high: 18, balanced: 23 },
  libx265: { high: 20, balanced: 26 },
  libsvtav1: { high: 28, balanced: 32 },
  'libvpx-vp9': { high: 24, balanced: 30 },
};

export function getCrfForCodec({ codec, quality }: { codec: string, quality: CrfQuality }): number | undefined {
  return crfByCodec[codec]?.[quality];
}

export function getCrfForEncoder({ encoder, quality }: { encoder: string, quality: CrfQuality }): number | undefined {
  return crfByEncoder[encoder]?.[quality];
}
