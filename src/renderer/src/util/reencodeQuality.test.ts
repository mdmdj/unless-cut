import { expect, test } from 'vitest';

import { getCrfForCodec, getCrfForEncoder } from './reencodeQuality';

test('getCrfForCodec uses the per-codec scale and biases high by default', () => {
  expect(getCrfForCodec({ codec: 'h264', quality: 'high' })).toBe(18);
  expect(getCrfForCodec({ codec: 'hevc', quality: 'high' })).toBe(20);
  expect(getCrfForCodec({ codec: 'av1', quality: 'high' })).toBe(28);
  expect(getCrfForCodec({ codec: 'vp9', quality: 'high' })).toBe(24);
  expect(getCrfForCodec({ codec: 'h264', quality: 'balanced' })).toBe(23);
  expect(getCrfForCodec({ codec: 'prores', quality: 'high' })).toBeUndefined();
});

test('getCrfForEncoder maps the encoder aliases used for lossy mode', () => {
  expect(getCrfForEncoder({ encoder: 'libx264', quality: 'high' })).toBe(18);
  expect(getCrfForEncoder({ encoder: 'libx265', quality: 'high' })).toBe(20);
  expect(getCrfForEncoder({ encoder: 'libsvtav1', quality: 'high' })).toBe(28);
  expect(getCrfForEncoder({ encoder: 'h264_nvenc', quality: 'high' })).toBeUndefined();
});
