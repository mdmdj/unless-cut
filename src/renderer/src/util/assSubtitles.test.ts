import { expect, test } from 'vitest';

import { formatAss, formatAssTime, parseAss, parseAssTime } from './assSubtitles';

const sample = `[Script Info]
Title: Test

[V4+ Styles]
Format: Name, Fontname, Fontsize
Style: Default,Arial,20

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.50,0:00:03.00,Default,,0,0,0,,Hello, world
Dialogue: 0,0:00:02.50,0:00:03.50,Default,,0,0,0,,Overlap
Comment: 0,0:00:00.00,0:00:01.00,Default,,0,0,0,,Ignored
`;

test('parseAssTime and formatAssTime', () => {
  expect(parseAssTime('1:02:03.45')).toBeCloseTo(3723.45);
  expect(formatAssTime(3723.45)).toBe('1:02:03.45');
});

test('parses events, keeps the header and text commas', () => {
  const file = parseAss(sample);
  expect(file).toBeDefined();
  expect(file!.events).toStrictEqual([
    { layer: '0', style: 'Default', name: '', marginL: '0', marginR: '0', marginV: '0', effect: '', start: 0.5, end: 3, text: 'Hello, world' },
    { layer: '0', style: 'Default', name: '', marginL: '0', marginR: '0', marginV: '0', effect: '', start: 2.5, end: 3.5, text: 'Overlap' },
  ]);
  expect(file!.header).toContain('[Events]');
  expect(file!.header).toContain('Format: Layer, Start, End');
  expect(file!.header).not.toContain('Dialogue:');
});

test('formats a parseable file', () => {
  const file = parseAss(sample)!;
  const formatted = formatAss({ ...file, events: [file.events[0]!] });
  expect(parseAss(formatted)!.events[0]).toStrictEqual(file.events[0]);
});
