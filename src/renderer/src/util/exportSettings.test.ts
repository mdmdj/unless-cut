import { expect, test } from 'vitest';

import { getCompatibilityOverrides, getEffectiveExportSettings } from './exportSettings';

const base = {
  maxCompatibility: false,
  avoidNegativeTs: 'auto',
  movFastStart: false,
  preserveMovData: true,
  keyframeCut: false,
  ffmpegExperimental: true,
} as const;

test('keeps the user settings when compatibility mode is off', () => {
  expect(getEffectiveExportSettings(base)).toStrictEqual(base);
});

test('overrides the compatibility-sensitive settings when compatibility mode is on', () => {
  expect(getEffectiveExportSettings({ ...base, maxCompatibility: true })).toStrictEqual({
    maxCompatibility: true,
    avoidNegativeTs: 'make_zero',
    movFastStart: true,
    preserveMovData: false,
    keyframeCut: true,
    ffmpegExperimental: false,
  });
});

test('getCompatibilityOverrides lists only the settings that actually change', () => {
  expect(getCompatibilityOverrides(base)).toStrictEqual([]);

  expect(getCompatibilityOverrides({
    maxCompatibility: true,
    avoidNegativeTs: 'make_zero',
    movFastStart: true,
    preserveMovData: false,
    keyframeCut: true,
    ffmpegExperimental: false,
  })).toStrictEqual([]);

  expect(getCompatibilityOverrides({ ...base, maxCompatibility: true })).toStrictEqual([
    'avoidNegativeTs', 'movFastStart', 'preserveMovData', 'keyframeCut', 'ffmpegExperimental',
  ]);
});
