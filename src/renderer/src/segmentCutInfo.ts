import type { SegmentToExport } from './types';

export type SegmentCutMode = 'lossless' | 'partial-encode' | 'full-encode' | 'unavailable';

export interface SegmentCutInfo {
  segment: SegmentToExport,
  mode: SegmentCutMode,
  /** Time (in the source) where the lossless part starts. Only set when the segment needs smart cut. */
  losslessCutFrom?: number | undefined,
  /** Approximate duration (in seconds) that will be re-encoded. */
  encodedDuration: number,
  /** Extra explanation for the mode, e.g. why smart cut is unavailable. */
  detail?: string | undefined,
}

/**
Decides how a segment will be cut. Mirrors the branches in `cutMultiple`:
- if the segment starts on a keyframe (or smart cut is off), it is a pure stream copy
- if the next keyframe is past the segment end, the whole segment has to be encoded
- otherwise only the part from the cut point to the next keyframe is encoded
*/
export function classifySegmentCut({ start, end, losslessCutFrom, segmentNeedsSmartCut }: {
  start: number,
  end: number,
  losslessCutFrom: number,
  segmentNeedsSmartCut: boolean,
}): Pick<SegmentCutInfo, 'mode' | 'encodedDuration' | 'losslessCutFrom'> {
  if (!segmentNeedsSmartCut) return { mode: 'lossless', encodedDuration: 0 };

  if (losslessCutFrom >= end) {
    return { mode: 'full-encode', encodedDuration: end - start, losslessCutFrom };
  }

  return {
    mode: 'partial-encode',
    encodedDuration: Math.max(0, losslessCutFrom - start),
    losslessCutFrom,
  };
}

export interface SegmentCutSummary {
  lossless: number,
  partialEncode: number,
  fullEncode: number,
  unavailable: number,
  totalEncodedDuration: number,
}

const countKeyByMode: Record<SegmentCutMode, 'lossless' | 'partialEncode' | 'fullEncode' | 'unavailable'> = {
  lossless: 'lossless',
  'partial-encode': 'partialEncode',
  'full-encode': 'fullEncode',
  unavailable: 'unavailable',
};

export function summarizeSegmentCutInfos(infos: SegmentCutInfo[]): SegmentCutSummary {
  const summary: SegmentCutSummary = {
    lossless: 0,
    partialEncode: 0,
    fullEncode: 0,
    unavailable: 0,
    totalEncodedDuration: 0,
  };

  for (const info of infos) {
    summary[countKeyByMode[info.mode]] += 1;

    if (info.mode === 'partial-encode' || info.mode === 'full-encode') {
      summary.totalEncodedDuration += info.encodedDuration;
    }
  }

  return summary;
}
