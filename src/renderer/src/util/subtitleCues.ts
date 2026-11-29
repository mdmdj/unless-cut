export interface SubtitleCue {
  start: number,
  end: number,
  text: string,
}

/**
Clips cues to a source window and shifts them so the window starts at 0.
`offset` is applied to the cue times first (same as the per-file subtitle offset used during export).
*/
export function clipCuesToWindow({ cues, windowStart, windowEnd, offset = 0 }: {
  cues: SubtitleCue[],
  windowStart: number,
  windowEnd: number,
  offset?: number | undefined,
}): SubtitleCue[] {
  const ret: SubtitleCue[] = [];
  for (const cue of cues) {
    const start = Math.max(cue.start + offset, windowStart);
    const end = Math.min(cue.end + offset, windowEnd);
    if (end <= start) continue;
    ret.push({ start: start - windowStart, end: end - windowStart, text: cue.text });
  }
  return ret;
}

export function shiftCues(cues: SubtitleCue[], offset: number): SubtitleCue[] {
  return cues.map((cue) => ({ ...cue, start: cue.start + offset, end: cue.end + offset }));
}

export function sortCues(cues: SubtitleCue[]): SubtitleCue[] {
  return cues.toSorted((a, b) => a.start - b.start);
}
