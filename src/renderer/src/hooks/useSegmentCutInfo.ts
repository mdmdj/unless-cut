import { useEffect, useMemo, useRef, useState } from 'react';

import { needsSmartCut } from '../smartcut';
import { classifySegmentCut } from '../segmentCutInfo';
import type { SegmentCutInfo } from '../segmentCutInfo';
import type { SegmentToExport } from '../types';
import type { FFprobeStream } from '../../../common/ffprobe';
import i18n from '../i18n';

function getErrorMessage(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

/**
Predicts, for every segment that is about to be exported, whether it will be a pure stream copy or
will need (partial) re-encoding. This is the same decision that `cutMultiple` makes during export,
computed ahead of time so that the export options can show it.
*/
export default function useSegmentCutInfo({ enabled, filePath, videoStream, videoStreamCount, detectedFps, segments }: {
  enabled: boolean,
  filePath: string | undefined,
  videoStream: Pick<FFprobeStream, 'index'> | undefined,
  videoStreamCount: number,
  detectedFps: number | undefined,
  segments: SegmentToExport[],
}) {
  const cacheRef = useRef<Map<string, { losslessCutFrom: number, segmentNeedsSmartCut: boolean }>>(new Map());
  const [infosByIndex, setInfosByIndex] = useState<Record<number, SegmentCutInfo>>({});
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    cacheRef.current = new Map();
  }, [filePath, videoStream]);

  useEffect(() => {
    if (!enabled || filePath == null || segments.length === 0) return undefined;

    let cancelled = false;

    (async () => {
      setInfosByIndex({});
      setAnalyzing(true);

      const next: Record<number, SegmentCutInfo> = {};

      for (const segment of segments) {
        if (cancelled) return;

        const { start, end } = segment;

        // No video track to re-encode (e.g. audio-only): stream copy is already sample-accurate.
        if (videoStreamCount === 0) {
          next[segment.originalIndex] = { segment, mode: 'lossless', encodedDuration: 0 };
          continue;
        }

        if (videoStream == null || videoStreamCount > 1) {
          next[segment.originalIndex] = {
            segment,
            mode: 'unavailable',
            encodedDuration: end - start,
            detail: i18n.t(videoStreamCount > 1
              ? 'Smart cut only works with one video track'
              : 'No video track available for smart cut'),
          };
          continue;
        }

        // The lossless start does not depend on the segment end, so cache by cut point.
        const cacheKey = String(start);
        let smartCut = cacheRef.current.get(cacheKey);
        if (smartCut == null) {
          try {
            smartCut = await needsSmartCut({ path: filePath, desiredCutFrom: start, videoStream });
            cacheRef.current.set(cacheKey, smartCut);
          } catch (err) {
            // The exporter falls back to encoding the whole segment when smart cut analysis fails.
            next[segment.originalIndex] = {
              segment,
              mode: 'full-encode',
              encodedDuration: end - start,
              detail: i18n.t('Smart cut unavailable: {{error}}', { error: getErrorMessage(err) }),
            };
            continue;
          }
        }

        if (cancelled) return;

        if (smartCut.segmentNeedsSmartCut && detectedFps == null) {
          // The exporter falls back to encoding the whole segment when the FPS is unknown.
          next[segment.originalIndex] = {
            segment,
            mode: 'full-encode',
            encodedDuration: end - start,
            detail: i18n.t('The whole clip is re-encoded because the FPS is unknown'),
          };
          continue;
        }

        next[segment.originalIndex] = {
          segment,
          ...classifySegmentCut({ start, end, losslessCutFrom: smartCut.losslessCutFrom, segmentNeedsSmartCut: smartCut.segmentNeedsSmartCut }),
        };
      }

      if (cancelled) return;
      setInfosByIndex(next);
      setAnalyzing(false);
    })().catch((err: unknown) => {
      console.error('Failed to analyze segment cut modes', err);
      if (!cancelled) setAnalyzing(false);
    });

    return () => {
      cancelled = true;
    };
  }, [detectedFps, enabled, filePath, segments, videoStream, videoStreamCount]);

  const active = enabled && filePath != null && segments.length > 0;

  // Keep the export order (the order of `segments`), not the key order of the record.
  const segmentCutInfos = useMemo(() => segments.flatMap((segment) => {
    const info = infosByIndex[segment.originalIndex];
    return info != null ? [info] : [];
  }), [infosByIndex, segments]);

  return { segmentCutInfos: active ? segmentCutInfos : [], analyzing: active && analyzing };
}
