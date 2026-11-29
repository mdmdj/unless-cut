// eslint-disable-next-line import-js/no-extraneous-dependencies
import { expect, test } from 'vitest';

import { getHdrCompatVideoCodec } from './compatPlayback.js';


test('getHdrCompatVideoCodec prefers the source codec', () => {
  const supported = new Set([
    'video/mp4; codecs="hvc1.2.4.L153.B0"',
    'video/mp4; codecs="av01.0.08M.10"',
  ]);

  expect(getHdrCompatVideoCodec({
    videoStream: { codec_name: 'av1' },
    hasAudio: false,
    isTypeSupported: (mimeType) => supported.has(mimeType),
  })).toStrictEqual({ encoder: 'libsvtav1', mseCodec: 'av01.0.08M.10', hdr: true });

  expect(getHdrCompatVideoCodec({
    videoStream: { codec_name: 'hevc' },
    hasAudio: false,
    isTypeSupported: (mimeType) => supported.has(mimeType),
  })).toStrictEqual({ encoder: 'libx265', mseCodec: 'hvc1.2.4.L153.B0', hdr: true });
});

test('getHdrCompatVideoCodec falls back to the other HDR codec', () => {
  expect(getHdrCompatVideoCodec({
    videoStream: { codec_name: 'hevc' },
    hasAudio: false,
    isTypeSupported: (mimeType) => mimeType.includes('av01.0.08M.10'),
  })).toStrictEqual({ encoder: 'libsvtav1', mseCodec: 'av01.0.08M.10', hdr: true });
});

test('getHdrCompatVideoCodec includes the audio codec in the MSE check', () => {
  const supported = new Set(['video/mp4; codecs="hvc1.2.4.L153.B0, mp4a.40.2"']);
  expect(getHdrCompatVideoCodec({
    videoStream: { codec_name: 'hevc' },
    hasAudio: true,
    isTypeSupported: (mimeType) => supported.has(mimeType),
  })?.mseCodec).toBe('hvc1.2.4.L153.B0');
});

test('getHdrCompatVideoCodec returns undefined when unsupported', () => {
  expect(getHdrCompatVideoCodec({
    videoStream: { codec_name: 'hevc' },
    hasAudio: false,
    isTypeSupported: () => false,
  })).toBeUndefined();
});
