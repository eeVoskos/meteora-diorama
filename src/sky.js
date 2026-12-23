// Time of day and weather: the button at the left of the bar, which shows the sky as it is, and the panel it opens.
// Every choice is a small picture of what it would look like with the rest left as it is.
import { say, segmented, toggle } from './controls.js';
import { postcard } from './postcard.js';
import { skyOf } from './scene.js';
import { createWeather } from './weather.js';

const TIME = { dawn: { en: 'Dawn', el: 'Αυγή' }, day: { en: 'Day', el: 'Μέρα' }, dusk: { en: 'Dusk', el: 'Δύση' }, night: { en: 'Night', el: 'Νύχτα' } };
const WEATHER = { sun: { en: 'Sun', el: 'Ήλιος' }, cloudy: { en: 'Cloudy', el: 'Συννεφιά' }, rain: { en: 'Rain', el: 'Βροχή' }, snow: { en: 'Snow', el: 'Χιόνι' } };
const REFRESH = 15 * 60e3; // ms between two looks at the live weather

const make = (tag, className, ...children) => {
  const n = document.createElement(tag);
  n.className = className;
  n.append(...children);
  return n;
};

// ui: the box the panel goes in; bar: its row of buttons; time, weather: from the address, may be missing or wrong.
export function createSky({ view, ui, bar, time, weather }) {
  const show = createWeather(view);
  const now = { time: view.setTime(time), weather: 'sun' };
  const cards = []; // [node, time or null for the chosen one, weather or null]
  const card = (t, w) => { const n = make('span', 'postcard'); cards.push([n, t, w]); return n; };

  const choices = (names, lead) => Object.entries(names).map(([value, text]) => ({ value, text, lead: lead(value) }));
  const times = segmented({ en: 'Time of day', el: 'Ώρα της ημέρας' }, choices(TIME, (t) => card(t, null)), now.time,
    (t) => { now.time = view.setTime(t); paint(); });
  const kinds = segmented({ en: 'Weather', el: 'Καιρός' }, choices(WEATHER, (w) => card(null, w)), 'sun',
    (w) => { setLive(false); setWeather(w); });
  const live = toggle({ en: 'Live', el: 'Live' }, setLive, { id: 'live-toggle', lead: make('span', 'dot') });
  say(live, { en: 'Live weather in Kalampaka', el: 'Live καιρός στην Καλαμπάκα' }, 'aria-label');
  const status = make('span', 'status');
  status.setAttribute('role', 'status');

  const head = (text, ...rest) => make('div', 'head', say(make('span', ''), text), ...rest);
  const panel = make('div', '', make('section', '', head({ en: 'Time of day', el: 'Ώρα της ημέρας' }), times.el),
    make('section', '', head({ en: 'Weather', el: 'Καιρός' }, status, live), kinds.el));
  panel.id = 'sky-panel';
  panel.hidden = true;

  const timeName = make('b', ''), weatherName = make('span', 'weather');
  const button = make('button', '', card(null, null), make('span', 'names', timeName, weatherName));
  button.type = 'button';
  button.id = 'sky-button';
  button.insertAdjacentHTML('beforeend', '<svg class="chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 7.5L6 4l3.5 3.5"/></svg>');
  button.setAttribute('aria-controls', panel.id);
  bar.prepend(button);
  ui.append(panel);

  function open(on) {
    if (on === !panel.hidden) return;
    const inside = panel.contains(document.activeElement);
    panel.hidden = !on;
    button.setAttribute('aria-expanded', String(on));
    if (on && button.matches(':focus-visible')) times.focus(); // keyboard users land on the choices
    if (!on && inside) button.focus();
  }
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => open(panel.hidden));
  ui.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
  document.addEventListener('pointerdown', (e) => { if (!ui.contains(e.target)) open(false); }); // back to the model

  function paint() {
    for (const [n, t, w] of cards) {
      const at = [t ?? now.time, w ?? now.weather], { background, svg } = postcard(...at, skyOf(...at));
      n.style.background = background;
      n.innerHTML = svg;
    }
    say(timeName, TIME[now.time]);
    say(weatherName, WEATHER[now.weather]);
  }
  function setWeather(w) {
    now.weather = w;
    kinds.set(w);
    show(w);
    paint();
  }

  let watch = null; // the live watch under way; an answer that comes after it ended is dropped
  function setLive(on) {
    clearInterval(watch?.timer);
    watch = on ? { answered: false } : null;
    live.setAttribute('aria-pressed', String(on));
    button.classList.toggle('live', on);
    say(status, on ? { en: 'Checking…', el: 'Έλεγχος…' } : { en: '', el: '' });
    if (!on) return;
    watch.timer = setInterval(look, REFRESH, watch);
    look(watch);
  }
  async function look(mine) {
    let kind;
    try {
      const res = await fetch('/api/weather', { signal: AbortSignal.timeout(10000) });
      kind = res.ok && (await res.json()).weather;
    } catch { /* no connection, or no such address on a plain file server: told below */ }
    if (mine !== watch) return;
    if (WEATHER[kind]) {
      mine.answered = true;
      say(status, { en: 'Kalampaka, right now', el: 'Στην Καλαμπάκα, τώρα' });
      setWeather(kind);
    } else if (!mine.answered) { // a later miss keeps the last answer and tries again
      setLive(false);
      say(status, { en: 'Not available right now', el: 'Δεν είναι διαθέσιμος τώρα' });
      open(true); // a link with ?weather=live must say why nothing changed
    }
  }

  if (weather === 'live') setLive(true);
  if (Object.hasOwn(WEATHER, weather ?? '')) setWeather(weather); else paint();
}
