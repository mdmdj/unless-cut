import { expect, test } from 'vitest';

import { classifySegmentCut, summarizeSegmentCutInfos } from './segmentCutInfo';
import type { SegmentCutInfo } from './segmentCutInfo';

test('classifySegmentCut: no smart cut needed -> lossless', () => {
  expect(classifySegmentCut({ start: 10, end: 20, losslessCutFrom: 10, segmentNeedsSmartCut: false }))
    .toStrictEqual({ mode: 'lossless', encodedDuration: 0 });
});

test('classifySegmentCut: next keyframe inside the segment -> partial encode', () => {
  expect(classifySegmentCut({ start: 10, end: 20, losslessCutFrom: 12.5, segmentNeedsSmartCut: true }))
    .toStrictEqual({ mode: 'partial-encode', encodedDuration: 2.5, losslessCutFrom: 12.5 });
});

test('classifySegmentCut: next keyframe after the segment -> full encode', () => {
  expect(classifySegmentCut({ start: 10, end: 20, losslessCutFrom: 25, segmentNeedsSmartCut: true }))
    .toStrictEqual({ mode: 'full-encode', encodedDuration: 10, losslessCutFrom: 25 });
});

test('classifySegmentCut: next keyframe exactly at the segment end -> full encode', () => {
  expect(classifySegmentCut({ start: 10, end: 20, losslessCutFrom: 20, segmentNeedsSmartCut: true }))
    .toStrictEqual({ mode: 'full-encode', encodedDuration: 10, losslessCutFrom: 20 });
});

test('summarizeSegmentCutInfos', () => {
  const segment = { start: 0, end: 1, originalIndex: 0 };
  const infos: SegmentCutInfo[] = [
    { segment, mode: 'lossless', encodedDuration: 0 },
    { segment, mode: 'partial-encode', encodedDuration: 0.5 },
    { segment, mode: 'partial-encode', encodedDuration: 0.25 },
    { segment, mode: 'full-encode', encodedDuration: 3 },
    { segment, mode: 'unavailable', encodedDuration: 4 },
  ];

  expect(summarizeSegmentCutInfos(infos)).toStrictEqual({
    lossless: 1,
    partialEncode: 2,
    fullEncode: 1,
    unavailable: 1,
    totalEncodedDuration: 3.75,
  });
});
