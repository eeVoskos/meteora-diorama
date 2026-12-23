// The time of day in Kalampaka, from where the sun stands there. Pure.
const LAT = 39.7, LON = 21.63; // degrees
const DARK = -6, HIGH = 10; // sun's height, degrees: night below the first (end of civil twilight), day above the second

// at: ms since 1970. The Astronomical Almanac's short formula, good to a hundredth of a degree.
export function sunAt(at) {
  const rad = Math.PI / 180, d = at / 864e5 - 10957.5; // days since noon, 1 January 2000 UTC
  const g = (357.529 + 0.98560028 * d) * rad, tilt = 23.439 * rad;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(l));
  const hour = (280.46062 + 360.98564737 * d + LON) * rad - Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l));
  const height = Math.asin(Math.sin(LAT * rad) * Math.sin(dec) + Math.cos(LAT * rad) * Math.cos(dec) * Math.cos(hour)) / rad;
  return { height, rising: Math.sin(hour) < 0 };
}

export function timeOfDay(at) {
  const { height, rising } = sunAt(at);
  return height < DARK ? 'night' : height > HIGH ? 'day' : rising ? 'dawn' : 'dusk';
}
