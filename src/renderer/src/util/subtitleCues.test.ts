import { expect, test } from 'vitest';

import { clipCuesToWindow, shiftCues, sortCues } from './subtitleCues';

test('clips a cue that starts before and ends inside the window', () => {
  expect(clipCuesToWindow({
    cues: [{ start: 0.5, end: 3, text: 'a' }],
    windowStart: 2,
    windowEnd: 5,
  })).toStrictEqual([{ start: 0, end: 1, text: 'a' }]);
});

test('clips a cue that starts inside and ends after the window', () => {
  expect(clipCuesToWindow({
    cues: [{ start: 4, end: 8, text: 'b' }],
    windowStart: 2,
    windowEnd: 5,
  })).toStrictEqual([{ start: 2, end: 3, text: 'b' }]);
});

test('drops cues outside the window and keeps cues spanning it', () => {
  expect(clipCuesToWindow({
    cues: [
      { start: 0, end: 1, text: 'before' },
      { start: 1, end: 6, text: 'span' },
      { start: 6, end: 7, text: 'after' },
    ],
    windowStart: 2,
    windowEnd: 5,
  })).toStrictEqual([{ start: 0, end: 3, text: 'span' }]);
});

test('applies the subtitle offset before clipping', () => {
  expect(clipCuesToWindow({
    cues: [{ start: 1, end: 4, text: 'offset' }],
    windowStart: 2,
    windowEnd: 5,
    offset: 1.5,
  })).toStrictEqual([{ start: 0.5, end: 3, text: 'offset' }]);
});

test('shiftCues and sortCues', () => {
  expect(sortCues(shiftCues([{ start: 1, end: 2, text: 'b' }, { start: 0, end: 1, text: 'a' }], 10)))
    .toStrictEqual([{ start: 10, end: 11, text: 'a' }, { start: 11, end: 12, text: 'b' }]);
});
