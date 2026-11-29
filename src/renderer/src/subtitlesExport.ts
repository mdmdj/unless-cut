import pMap from 'p-map';
import i18n from 'i18next';

import { extractSubtitleTrack, extractSubtitleTrackAss, findKeyframeNearTime, getDuration, readFileFfprobeMeta, runFfmpeg } from './ffmpeg';
import { formatSrt, parseSrt } from './edlFormats';
import { clipCuesToWindow, shiftCues, sortCues } from './util/subtitleCues';
import type { SubtitleCue } from './util/subtitleCues';
import { formatAss, parseAss } from './util/assSubtitles';
import type { AssEvent, AssFile } from './util/assSubtitles';
import { isMov } from './util/streams';
import { deleteDispositionValue } from './types';
import type { AllFilesMeta, CopyfileStreams, LiteFFprobeStream, ParamsByFile, StreamParams } from './types';
import { dirname, join, parse as parsePath } from './util/path';

const { mkdir, rename, unlink, writeFile } = window.require('node:fs/promises');

const textSubtitleCodecs = new Set([
  'subrip', 'srt', 'ass', 'ssa', 'mov_text', 'webvtt', 'text',
  'subviewer', 'subviewer1', 'microdvd', 'jacosub', 'sami', 'realtext', 'stl', 'vplayer',
]);

const matroskaFormats = new Set(['matroska', 'mkv']);

export interface SubtitleTrack {
  path: string,
  stream: LiteFFprobeStream,
  streamIndex: number,
  codecName: string,
  offset: number,
  params: StreamParams | undefined,
}

export interface SubtitleExportSegment {
  /** Source time where the exported video actually starts (e.g. the previous keyframe in lossless mode). */
  actualStart: number,
  /** Duration of the exported file. */
  duration: number,
}

export interface SubtitleOutput {
  path: string,
  /** One segment for a per-segment file, all segments (in order) for a merged file. */
  segments: SubtitleExportSegment[],
}

export function isSubtitleMuxSupported(outFormat: string | undefined) {
  if (outFormat == null) return false;
  return isMov(outFormat) || outFormat === 'webm' || matroskaFormats.has(outFormat);
}

/** Removes subtitle stream ids so the base cut can be done without subtitles (they are muxed afterwards). */
export function getCopyFileStreamsWithoutSubtitles({ copyFileStreams, allFilesMeta }: {
  copyFileStreams: CopyfileStreams,
  allFilesMeta: AllFilesMeta,
}): CopyfileStreams {
  return copyFileStreams.flatMap(({ path, streamIds }) => {
    const streams = allFilesMeta[path]?.streams ?? [];
    const nonSubtitleStreamIds = streamIds.filter((streamId) => streams.find((stream) => stream.index === streamId)?.codec_type !== 'subtitle');
    return nonSubtitleStreamIds.length > 0 ? [{ path, streamIds: nonSubtitleStreamIds }] : [];
  });
}

/** Subtitle tracks selected for export that can be rebuilt from text. Bitmap tracks are left alone. */
export function getTextSubtitleTracks({ copyFileStreams, allFilesMeta, paramsByFile }: {
  copyFileStreams: CopyfileStreams,
  allFilesMeta: AllFilesMeta,
  paramsByFile: ParamsByFile,
}): { tracks: SubtitleTrack[], hasUnsupported: boolean } {
  const tracks: SubtitleTrack[] = [];
  let hasUnsupported = false;

  for (const { path, streamIds } of copyFileStreams) {
    const streams = allFilesMeta[path]?.streams ?? [];
    for (const streamIndex of streamIds) {
      const stream = streams.find((s) => s.index === streamIndex);
      if (stream == null) {
        hasUnsupported = true;
        continue;
      }
      if (stream.codec_type !== 'subtitle') continue;

      const codecName = stream.codec_name;
      if (codecName == null || !textSubtitleCodecs.has(codecName)) {
        hasUnsupported = true;
        continue;
      }

      tracks.push({
        path,
        stream,
        streamIndex,
        codecName,
        offset: paramsByFile.get(path)?.offset ?? 0,
        params: paramsByFile.get(path)?.paramsByStream.get(streamIndex),
      });
    }
  }

  return { tracks, hasUnsupported };
}

async function getActualSegmentStart({ segment, filePath, videoStream, keyframeCut, enableSmartCut }: {
  segment: { start: number, end: number },
  filePath: string,
  videoStream: Pick<LiteFFprobeStream, 'index'> | undefined,
  keyframeCut: boolean,
  enableSmartCut: boolean,
}) {
  // Frame-accurate mode re-encodes the head from the desired cut point, and audio-only cuts
  // are sample-accurate, so the video starts exactly at the segment start.
  if (enableSmartCut || videoStream == null) return segment.start;

  try {
    const keyframe = await findKeyframeNearTime({
      filePath,
      streamIndex: videoStream.index,
      time: segment.start,
      // Keyframe cut starts at the previous keyframe; normal cut starts at the next one.
      mode: keyframeCut ? 'before' : 'after',
    });
    return keyframe ?? segment.start;
  } catch (err) {
    console.warn('Failed to find the keyframe for subtitle alignment', err);
    return segment.start;
  }
}

export async function getSubtitleSegments({ segments, outputPaths, filePath, videoStream, keyframeCut, enableSmartCut }: {
  segments: { start: number, end: number }[],
  outputPaths: string[],
  filePath: string,
  videoStream: Pick<LiteFFprobeStream, 'index'> | undefined,
  keyframeCut: boolean,
  enableSmartCut: boolean,
}): Promise<SubtitleExportSegment[]> {
  return pMap(segments, async (segment, i) => {
    const outputPath = outputPaths[i];
    let duration: number | undefined;
    if (outputPath != null) {
      try {
        duration = await getDuration(outputPath);
      } catch (err) {
        console.warn('Failed to read exported segment duration for subtitles', outputPath, err);
      }
    }
    const actualStart = await getActualSegmentStart({ segment, filePath, videoStream, keyframeCut, enableSmartCut });
    return { actualStart, duration: duration ?? (segment.end - segment.start) };
  }, { concurrency: 1 });
}

function getSubtitleMuxCodec({ outFormat, kind }: { outFormat: string | undefined, kind: 'srt' | 'ass' }) {
  if (outFormat == null) return undefined;
  if (isMov(outFormat)) return 'mov_text';
  if (outFormat === 'webm') return 'webvtt';
  if (matroskaFormats.has(outFormat)) return kind === 'ass' ? 'ass' : 'srt';
  return undefined;
}

function getDispositionArg(track: SubtitleTrack) {
  const { disposition } = track.params ?? {};
  if (disposition === deleteDispositionValue) return '0';
  if (disposition != null) return disposition;

  const flags = Object.entries(track.stream.disposition ?? {})
    .filter(([, value]) => value === 1)
    .map(([key]) => key);
  return flags.length > 0 ? flags.join(',') : '0';
}

function getAssEventsForSegments({ file, segments, offset }: {
  file: AssFile,
  segments: SubtitleExportSegment[],
  offset: number,
}) {
  const events: AssEvent[] = [];
  let cumulative = 0;

  for (const segment of segments) {
    const windowStart = segment.actualStart;
    const windowEnd = segment.actualStart + segment.duration;
    for (const event of file.events) {
      const start = Math.max(event.start + offset, windowStart);
      const end = Math.min(event.end + offset, windowEnd);
      if (end <= start) continue;
      events.push({ ...event, start: start - windowStart + cumulative, end: end - windowStart + cumulative });
    }
    cumulative += segment.duration;
  }

  return events.toSorted((a, b) => a.start - b.start);
}

function getSrtCuesForSegments({ cues, segments, offset }: {
  cues: SubtitleCue[],
  segments: SubtitleExportSegment[],
  offset: number,
}) {
  const ret: SubtitleCue[] = [];
  let cumulative = 0;

  for (const segment of segments) {
    const clipped = clipCuesToWindow({
      cues,
      windowStart: segment.actualStart,
      windowEnd: segment.actualStart + segment.duration,
      offset,
    });
    ret.push(...shiftCues(clipped, cumulative));
    cumulative += segment.duration;
  }

  return sortCues(ret);
}

async function loadSubtitleTrack(track: SubtitleTrack) {
  if (track.codecName === 'ass' || track.codecName === 'ssa') {
    const text = await extractSubtitleTrackAss(track.path, track.streamIndex);
    const file = parseAss(text);
    if (file == null) throw new Error(i18n.t('Unable to parse the subtitle track'));
    return { kind: 'ass' as const, file };
  }

  const text = await extractSubtitleTrack(track.path, track.streamIndex);
  const cues: SubtitleCue[] = parseSrt(text).map(({ start, end, lines }) => ({
    start,
    end,
    text: lines.join('\n'),
  }));
  return { kind: 'srt' as const, cues };
}

type LoadedSubtitleTrack = Awaited<ReturnType<typeof loadSubtitleTrack>>;

function buildSubtitleText({ loaded, offset, segments }: {
  loaded: LoadedSubtitleTrack,
  offset: number,
  segments: SubtitleExportSegment[],
}) {
  if (loaded.kind === 'ass') {
    const events = getAssEventsForSegments({ file: loaded.file, segments, offset });
    return {
      text: formatAss({ header: loaded.file.header, events }),
      kind: 'ass' as const,
      hasCues: events.length > 0,
    };
  }

  const cues = getSrtCuesForSegments({ cues: loaded.cues, segments, offset });
  return {
    text: formatSrt(cues.map(({ start, end, text: cueText }) => ({ start, end, name: cueText }))),
    kind: 'srt' as const,
    hasCues: cues.length > 0,
  };
}

export function isSubtitleOnlyFormat(outFormat: string | undefined) {
  return outFormat != null && ['srt', 'ass', 'webvtt'].includes(outFormat);
}

async function replaceFile({ sourcePath, targetPath }: { sourcePath: string, targetPath: string }) {
  const backupPath = `${targetPath}.subs-bak`;
  await rename(targetPath, backupPath);
  try {
    await rename(sourcePath, targetPath);
    await unlink(backupPath);
  } catch (err) {
    await rename(backupPath, targetPath).catch(() => undefined);
    throw err;
  }
}

const emptySubtitleText = {
  srt: '',
  ass: '[Script Info]\nScriptType: v4.00+\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n',
  webvtt: 'WEBVTT\n',
};

/**
Replaces a subtitle-only output (e.g. exporting one subtitle track as .srt) with a freshly built
file, since that output has no video/audio to mux into.
*/
export async function replaceSubtitleOnlyOutputs({ outputs, track, outFormat }: {
  outputs: SubtitleOutput[],
  track: SubtitleTrack,
  outFormat: string | undefined,
}): Promise<{ warnings: string[] }> {
  const warnings: string[] = [];
  if (outFormat == null || !isSubtitleOnlyFormat(outFormat)) return { warnings };

  let loaded: LoadedSubtitleTrack;
  try {
    loaded = await loadSubtitleTrack(track);
  } catch (err) {
    console.error('Failed to extract subtitle track', track, err);
    warnings.push(i18n.t('Failed to read a subtitle track, it was copied without timing adjustments.'));
    return { warnings };
  }

  const targetKind = outFormat === 'ass' ? 'ass' : (outFormat === 'srt' ? 'srt' : 'webvtt');
  const tempFiles: string[] = [];

  try {
    for (const output of outputs) {
      const built = buildSubtitleText({ loaded, offset: track.offset, segments: output.segments });
      const sourceTemp = join(dirname(output.path), `.llc-subtitle-${Date.now()}-${Math.random().toString(36).slice(2)}.${built.kind}`);
      await mkdir(dirname(sourceTemp), { recursive: true });
      await writeFile(sourceTemp, built.text, 'utf8');
      tempFiles.push(sourceTemp);

      let targetTemp = sourceTemp;
      if (built.kind !== targetKind) {
        const targetExt = targetKind === 'webvtt' ? 'vtt' : targetKind;
        targetTemp = join(dirname(output.path), `.llc-subtitle-${Date.now()}-${Math.random().toString(36).slice(2)}.${targetExt}`);
        await (built.hasCues
          ? runFfmpeg(['-hide_banner', '-i', sourceTemp, '-f', outFormat, '-y', targetTemp])
          : writeFile(targetTemp, emptySubtitleText[targetKind], 'utf8'));
        tempFiles.push(targetTemp);
      }

      await replaceFile({ sourcePath: targetTemp, targetPath: output.path });
    }
  } finally {
    await Promise.all(tempFiles.map((path) => unlink(path).catch(() => undefined)));
  }

  return { warnings };
}

async function muxSubtitles({ outputPath, outFormat, trackFiles, movFastStart, preserveMovData }: {
  outputPath: string,
  outFormat: string,
  trackFiles: { path: string, codec: string, track: SubtitleTrack }[],
  movFastStart: boolean,
  preserveMovData: boolean,
}) {
  const baseMeta = await readFileFfprobeMeta(outputPath);
  const nonSubtitleStreamCount = baseMeta.streams.filter((stream) => stream.codec_type !== 'subtitle').length;

  const { ext } = parsePath(outputPath);
  const tempOutPath = `${outputPath.slice(0, outputPath.length - ext.length)}.subs-tmp${ext}`;

  const args = ['-hide_banner', '-i', outputPath];
  for (const { path } of trackFiles) args.push('-i', path);

  args.push('-map', '0', '-map', '-0:s');
  trackFiles.forEach((_, i) => { args.push('-map', `${i + 1}:0`); });
  args.push('-map_metadata', '0', '-map_chapters', '0', '-c', 'copy');

  trackFiles.forEach(({ codec }, i) => { args.push(`-c:s:${i}`, codec); });

  trackFiles.forEach(({ track }, i) => {
    const globalIndex = nonSubtitleStreamCount + i;
    const tags = track.stream.tags ?? {};
    const addMetadata = (key: string, value: string | undefined) => {
      if (value != null && value !== '') args.push(`-metadata:s:${globalIndex}`, `${key}=${value}`);
    };

    addMetadata('language', tags.language);
    addMetadata('title', tags.title);
    addMetadata('handler_name', tags.handler_name);
    const customMetadata = track.params?.metadata ?? {};
    for (const [key, value] of Object.entries(customMetadata)) addMetadata(key, value);

    args.push(`-disposition:${globalIndex}`, getDispositionArg(track));
  });

  if (isMov(outFormat)) {
    if (preserveMovData) args.push('-movflags', 'use_metadata_tags');
    if (movFastStart) args.push('-movflags', '+faststart');
  }
  if (matroskaFormats.has(outFormat)) args.push('-default_mode', 'infer_no_subs');

  args.push('-ignore_unknown', '-f', outFormat, '-y', tempOutPath);

  try {
    await runFfmpeg(args);
    await replaceFile({ sourcePath: tempOutPath, targetPath: outputPath });
  } catch (err) {
    await unlink(tempOutPath).catch(() => undefined);
    throw err;
  }
}

/**
Rebuilds text subtitle tracks for the exported file(s) from the original cues, so cues that are
active at the cut points are kept, cue endings are clipped and merged timelines are shifted.
*/
export async function addSubtitlesToOutputs({ outputs, tracks, outFormat, movFastStart, preserveMovData, hasUnsupported }: {
  outputs: SubtitleOutput[],
  tracks: SubtitleTrack[],
  outFormat: string | undefined,
  movFastStart: boolean,
  preserveMovData: boolean,
  hasUnsupported: boolean,
}): Promise<{ warnings: string[] }> {
  const warnings: string[] = [];

  if (hasUnsupported) {
    warnings.push(i18n.t('Some subtitle tracks could not be adjusted (bitmap or unsupported subtitle format). They were copied as before.'));
    return { warnings };
  }

  if (tracks.length === 0) return { warnings };

  const supportedTracks = tracks.filter((track) => getSubtitleMuxCodec({ outFormat, kind: track.codecName === 'ass' || track.codecName === 'ssa' ? 'ass' : 'srt' }) != null);
  if (supportedTracks.length !== tracks.length) {
    warnings.push(i18n.t('Subtitle timing was not adjusted because the output format does not support these subtitle tracks.'));
    return { warnings };
  }
  if (supportedTracks.length === 0 || outFormat == null) return { warnings };

  const loadedTracks = await pMap(supportedTracks, async (track) => {
    try {
      return { track, loaded: await loadSubtitleTrack(track) };
    } catch (err) {
      console.error('Failed to extract subtitle track', track, err);
      warnings.push(i18n.t('Failed to read a subtitle track, it was copied without timing adjustments.'));
      return undefined;
    }
  }, { concurrency: 2 });

  const tempFiles: string[] = [];

  try {
    for (const output of outputs) {
      const trackFiles: { path: string, codec: string, track: SubtitleTrack }[] = [];

      for (const item of loadedTracks) {
        if (item == null) continue;
        const { track, loaded } = item;

        const built = buildSubtitleText({ loaded, offset: track.offset, segments: output.segments });
        if (!built.hasCues) continue;

        const codec = getSubtitleMuxCodec({ outFormat, kind: built.kind });
        if (codec == null) continue;

        const tempPath = join(dirname(output.path), `.llc-subtitle-${Date.now()}-${Math.random().toString(36).slice(2)}.${built.kind}`);
        await mkdir(dirname(tempPath), { recursive: true });
        await writeFile(tempPath, built.text, 'utf8');
        tempFiles.push(tempPath);
        trackFiles.push({ path: tempPath, codec, track });
      }

      if (trackFiles.length === 0) continue;

      try {
        await muxSubtitles({ outputPath: output.path, outFormat, trackFiles, movFastStart, preserveMovData });
      } catch (err) {
        console.error('Failed to mux adjusted subtitles', output.path, err);
        warnings.push(i18n.t('Failed to adjust subtitles in {{path}}.', { path: output.path }));
      }
    }
  } finally {
    await Promise.all(tempFiles.map((path) => unlink(path).catch(() => undefined)));
  }

  return { warnings };
}
