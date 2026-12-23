// The little pictures on the time and weather buttons: Meteora under the sky the model would have. Plain SVG text, no DOM.
import { P } from './palette.js';

const BODY = { dawn: [13, 25], day: [47, 11], dusk: [52, 24], night: [47, 11] }; // where the sun or moon stands
const CLOUD = 'a5 5 0 0 1 1-10 9 9 0 0 1 17-3 7 7 0 0 1 11 4 5 5 0 0 1 1 9z';
const NEAR = 'M17 46l2-20q1-8 8-9 8-1 14 0 5 1 6 9l3 20z';
const FAR = 'M-2 46l2-15q1-6 7-6 6 0 7 7l2 14zM47 46l1-19q1-7 7-7 6 0 7 8l3 18z';
const STARS = 'M8 8h1M20 5h1M30 11h1M13 17h1M59 21h1M36 4h1';
const DROPS = 'M12 21l-2 6M24 24l-2 6M35 20l-2 6M46 25l-2 6M56 20l-2 6M18 33l-2 6M40 34l-2 6M52 35l-2 6';
const FLAKES = 'M9 22h.1M20 27h.1M30 21h.1M43 24h.1M55 21h.1M14 35h.1M37 33h.1M50 34h.1M60 31h.1';

// sky: [top, horizon] as CSS colours. Returns the CSS background and the SVG that lies on it.
export function postcard(time, weather, sky) {
  const c = P.postcard[time], [x, y] = BODY[time], clear = weather === 'sun', night = time === 'night', white = weather === 'snow';
  const line = (d, width, colour) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;
  const svg = (night && clear ? line(STARS, 1.1, c.light) : '')
    + `<circle cx="${x}" cy="${y}" r="5" fill="${c.light}" opacity="${clear ? 1 : 0.45}"/>`
    + (clear ? '' : `<g fill="${c.cloud[weather === 'rain' ? 1 : 0]}"><path d="M8 20${CLOUD}"/><path d="M34 16${CLOUD}"/></g>`)
    + `<path d="${FAR}" fill="${c.far}"/><path d="${NEAR}" fill="${c.near}"/><path d="M38 17q8 0 9 9l3 20H40z" fill="${c.shade}"/>`
    + (white ? line('M1 28q2-3 6-3 4 0 6 3M49 24q2-4 6-4 5 0 6 4M20 22q2-5 7-5h14q4 0 5 4', 2.4, c.snow) : '')
    + `<path d="M25 11h7v6h-7zM32 12.5h8V17h-8z" fill="${c.wall}"/><path d="M24 11.5l4.5-4 4.5 4zM32 13l2-2.5h5l2 2.5z" fill="${white ? c.snow : c.roof}"/>`
    + (night ? `<path d="M27.5 13h1.8v2h-1.8zM35 14h1.6v1.5H35z" fill="${P.lamp}"/>` : '')
    + `<path d="M-1 41q16-5 33-2t33-1v8H-1z" fill="${white ? c.snow : c.ground}"/>`
    + (weather === 'rain' ? line(DROPS, 1.2, c.drop) : white ? line(FLAKES, 2.2, P.snow) : '');
  return { background: `linear-gradient(${sky[0]}, ${sky[1]})`, svg: `<svg viewBox="0 0 64 44" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${svg}</svg>` };
}
