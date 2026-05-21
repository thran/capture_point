export const APP_LOCALE = 'cs-CZ';
export const APP_TIME_ZONE = 'Europe/Prague';

function getZonedParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function getTimeZoneOffsetMs(date: Date) {
  const parts = getZonedParts(date);
  const zonedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return zonedAsUtc - date.getTime();
}

export function toDateTimeLocalValue(date: Date) {
  const parts = getZonedParts(date);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function parseDateTimeLocalValue(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})$/);
  if (!match) return new Date(value);

  const [, year, month, day, hour, minute] = match.map(Number);
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);

  const firstOffset = getTimeZoneOffsetMs(new Date(localAsUtc));
  const firstResult = new Date(localAsUtc - firstOffset);
  const secondOffset = getTimeZoneOffsetMs(firstResult);

  return new Date(localAsUtc - secondOffset);
}

export function formatCzechDateTime(date: Date) {
  const parts = getZonedParts(date);
  return `${parts.day}. ${parts.month}. ${parts.year} ${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function formatCzechTime(date: Date) {
  const parts = getZonedParts(date);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}
