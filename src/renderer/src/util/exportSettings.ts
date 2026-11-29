import type { AvoidNegativeTs } from '../../../common/types';

export interface ExportSettingsInput {
  maxCompatibility: boolean,
  avoidNegativeTs: AvoidNegativeTs,
  movFastStart: boolean,
  preserveMovData: boolean,
  keyframeCut: boolean,
  ffmpegExperimental: boolean,
}

export type EffectiveExportSettings = ExportSettingsInput;

export type CompatibilityOverride = 'avoidNegativeTs' | 'movFastStart' | 'preserveMovData' | 'keyframeCut' | 'ffmpegExperimental';

export function getCompatibilityOverrides(input: ExportSettingsInput): CompatibilityOverride[] {
  if (!input.maxCompatibility) return [];

  const overrides: CompatibilityOverride[] = [];
  if (input.avoidNegativeTs !== 'make_zero') overrides.push('avoidNegativeTs');
  if (!input.movFastStart) overrides.push('movFastStart');
  if (input.preserveMovData) overrides.push('preserveMovData');
  if (!input.keyframeCut) overrides.push('keyframeCut');
  if (input.ffmpegExperimental) overrides.push('ffmpegExperimental');
  return overrides;
}

/**
"Maximize compatibility" is an export-time override, not a set of stored settings, so that turning it
off restores the user's previous choices. These are the settings that are most likely to trip up
players/platforms that are picky about timestamps or container layout. See docs/features.md.
*/
export function getEffectiveExportSettings(input: ExportSettingsInput): EffectiveExportSettings {
  if (!input.maxCompatibility) return { ...input };

  return {
    ...input,
    avoidNegativeTs: 'make_zero',
    movFastStart: true,
    preserveMovData: false,
    keyframeCut: true,
    ffmpegExperimental: false,
  };
}
