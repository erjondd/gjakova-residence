/**
 * Sun position (altitude / azimuth) for a date, time and location — the standard low-precision
 * solar position algorithm (as used by SunCalc), accurate to well under a degree.
 */
const rad = Math.PI / 180;
const DAY_MS = 86400000;
const J1970 = 2440588;
const J2000 = 2451545;
const OBLIQUITY = rad * 23.4397;

function toDays(date: Date) {
  return date.valueOf() / DAY_MS - 0.5 + J1970 - J2000;
}

/** Returns altitude (radians above horizon) and bearing (radians clockwise from true north). */
export function sunPosition(date: Date, lat: number, lng: number) {
  const lw = rad * -lng;
  const phi = rad * lat;
  const d = toDays(date);
  const M = rad * (357.5291 + 0.98560028 * d);
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + rad * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(OBLIQUITY) * Math.sin(L));
  const ra = Math.atan2(Math.sin(L) * Math.cos(OBLIQUITY), Math.cos(L));
  const H = rad * (280.16 + 360.9856235 * d) - lw - ra;
  const altitude = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const azimuthFromSouth = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  return { altitude, bearing: azimuthFromSouth + Math.PI };
}

/** Last Sunday of a month (UTC date number). */
function lastSunday(year: number, month: number) {
  const d = new Date(Date.UTC(year, month + 1, 0));
  return d.getUTCDate() - d.getUTCDay();
}

/** Central European Time offset (hours) for a local date in Kosovo, including summer time. */
export function cetOffset(year: number, month: number, day: number, hour: number) {
  const start = Date.UTC(year, 2, lastSunday(year, 2), 2);
  const end = Date.UTC(year, 9, lastSunday(year, 9), 3);
  const t = Date.UTC(year, month, day, hour);
  return t >= start && t < end ? 2 : 1;
}

/** UTC Date for a local (Kosovo) date and decimal hour. */
export function localTimeToDate(year: number, month: number, day: number, hour: number) {
  const offset = cetOffset(year, month, day, Math.floor(hour));
  return new Date(Date.UTC(year, month, day) + (hour - offset) * 3600000);
}

/**
 * Unit vector pointing at the sun in scene space. Scene convention: −Z is north and +X east when
 * `northRotationDeg` is 0; rotate with `northRotationDeg` (clockwise, seen from above) to match the model.
 */
export function sunDirection(altitude: number, bearing: number, northRotationDeg: number): [number, number, number] {
  const b = bearing + northRotationDeg * rad;
  const h = Math.cos(altitude);
  return [Math.sin(b) * h, Math.sin(altitude), -Math.cos(b) * h];
}
