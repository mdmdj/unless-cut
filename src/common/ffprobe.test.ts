// eslint-disable-next-line import-js/no-extraneous-dependencies
import { expect, test } from 'vitest';

import { isHdrVideoStream } from './ffprobe.js';


test('isHdrVideoStream', () => {
  expect(isHdrVideoStream({ color_transfer: 'smpte2084' })).toBe(true);
  expect(isHdrVideoStream({ color_transfer: 'arib-std-b67' })).toBe(true);
  expect(isHdrVideoStream({ color_transfer: 'SMPTE2084' })).toBe(true);
  expect(isHdrVideoStream({ color_transfer: 'bt709' })).toBe(false);
  expect(isHdrVideoStream({ color_transfer: 'bt2020-10' })).toBe(false);
  expect(isHdrVideoStream({})).toBe(false);
});
