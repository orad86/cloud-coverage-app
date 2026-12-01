/** Open-Meteo-style local hour ("2026-12-01T19:00") for an instant in an IANA zone. */
export function localHour(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:00`;
}

export function findNowIndex(times: string[], instant: Date, timeZone: string): number {
  return times.indexOf(localHour(instant, timeZone));
}

/** Wall-clock strings carry no offset; pin them to UTC so the viewer's zone can't shift them. */
export function wallClock(time: string): Date {
  return new Date(`${time}:00Z`);
}
