export interface AssEvent {
  layer: string,
  style: string,
  name: string,
  marginL: string,
  marginR: string,
  marginV: string,
  effect: string,
  start: number,
  end: number,
  text: string,
}

export interface AssFile {
  /** Everything up to and including the Format line of the [Events] section. */
  header: string,
  events: AssEvent[],
}

const assTimeRegex = /^(\d+):(\d{2}):(\d{2})[.](\d{2})$/;

export function parseAssTime(value: string) {
  const match = assTimeRegex.exec(value.trim());
  if (match == null) return undefined;
  const [, h, m, s, cs] = match;
  return (Number(h) * 3600) + (Number(m) * 60) + Number(s) + (Number(cs) / 100);
}

const pad = (value: number) => String(value).padStart(2, '0');

export function formatAssTime(seconds: number) {
  const totalCentiseconds = Math.max(0, Math.round(seconds * 100));
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const secs = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);
  return `${hours}:${pad(minutes)}:${pad(secs)}.${pad(centiseconds)}`;
}

/**
Parses the [Events] section of an ASS/SSA file. Returns undefined if the file does not have the
standard Dialogue format, in which case the caller should fall back to SRT.
*/
export function parseAss(text: string): AssFile | undefined {
  const lines = text.split(/\r?\n/);
  const eventsHeaderLines: string[] = [];
  let inEvents = false;
  let foundEvents = false;
  let foundFormat = false;
  let index = 0;

  for (; index < lines.length; index += 1) {
    const line = lines[index]!;
    eventsHeaderLines.push(line);

    if (line.trim().toLowerCase() === '[events]') {
      inEvents = true;
      foundEvents = true;
      continue;
    }
    if (inEvents && line.trimStart().toLowerCase().startsWith('format:')) {
      foundFormat = true;
      index += 1;
      break;
    }
    if (foundEvents && line.trimStart().startsWith('[')) break;
  }

  if (!foundEvents || !foundFormat) return undefined;

  const events: AssEvent[] = [];
  for (; index < lines.length; index += 1) {
    const line = lines[index]!;
    if (line.trimStart().startsWith('[')) break;
    if (!line.startsWith('Dialogue:')) continue;

    // Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
    const rawFields = line.slice('Dialogue:'.length).split(',');
    if (rawFields.length < 10) continue;
    // Text is allowed to contain commas.
    const fields = [...rawFields.slice(0, 9), rawFields.slice(9).join(',')];

    const start = parseAssTime(fields[1] ?? '');
    const end = parseAssTime(fields[2] ?? '');
    if (start == null || end == null) continue;

    events.push({
      layer: fields[0]?.trim() ?? '0',
      start,
      end,
      style: fields[3] ?? 'Default',
      name: fields[4] ?? '',
      marginL: fields[5] ?? '0',
      marginR: fields[6] ?? '0',
      marginV: fields[7] ?? '0',
      effect: fields[8] ?? '',
      text: fields[9] ?? '',
    });
  }

  return { header: eventsHeaderLines.join('\n'), events };
}

export function formatAss(file: AssFile) {
  const eventLines = file.events.map((event) => `Dialogue: ${[
    event.layer,
    formatAssTime(event.start),
    formatAssTime(event.end),
    event.style,
    event.name,
    event.marginL,
    event.marginR,
    event.marginV,
    event.effect,
    event.text,
  ].join(',')}`);
  return `${[file.header, ...eventLines].filter((line) => line !== '').join('\n')}\n`;
}
