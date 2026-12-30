// Time of day and weather: the button at the left of the bar, which shows the sky as it is, and the panel it opens.
// Every choice is a small picture of what it would look like with the rest left as it is. Live sets both as they are in Kalampaka.
import { say, segmented } from './controls.js';
import { timeOfDay } from './daytime.js';
import { postcard } from './postcard.js';
import { skyOf } from './scene.js';
import { createWeather } from './weather.js';

const TIME = { dawn: { en: 'Dawn', el: 'Αυγή' }, day: { en: 'Day', el: 'Μέρα' }, dusk: { en: 'Dusk', el: 'Δύση' }, night: { en: 'Night', el: 'Νύχτα' } };
const WEATHER = { sun: { en: 'Sun', el: 'Ήλιος' }, cloudy: { en: 'Cloudy', el: 'Συννεφιά' }, rain: { en: 'Rain', el: 'Βροχή' }, snow: { en: 'Snow', el: 'Χιόνι' } };
const REFRESH = 15 * 60e3; // ms between two looks at the live time and weather
const NOW = { en: 'As it is in Kalampaka now', el: 'Όπως είναι τώρα στην Καλαμπάκα' };

const make = (tag, className, ...children) => {
  const n = document.createElement(tag);
  n.className = className;
  n.append(...children);
  return n;
};

// ui: the box the panel goes in; bar: its row of buttons; time, weather: from the address, may be missing or wrong;
// onChange: told the time and weather shown, now and after every change.
export function createSky({ view, ui, bar, time, weather, onChange }) {
  const show = createWeather(view);
  const now = { time: view.setTime(time), weather: 'sun' };
  const cards = []; // [node, time or null for the chosen one, weather or null]
  const card = (t, w) => { const n = make('span', 'postcard'); cards.push([n, t, w]); return n; };

  const choices = (names, lead) => Object.entries(names).map(([value, text]) => ({ value, text, lead: lead(value) }));
  const times = segmented({ en: 'Time of day', el: 'Ώρα της ημέρας' }, choices(TIME, (t) => card(t, null)), now.time,
    (t) => { setLive(false); setTime(t); });
  const kinds = segmented({ en: 'Weather', el: 'Καιρός' }, choices(WEATHER, (w) => card(null, w)), 'sun',
    (w) => { setLive(false); setWeather(w); });
  // The whole row is the switch. What it says while looking or failing is also in `spoken`, as a button's own text is not announced when it changes.
  const status = say(make('span', 'status'), NOW), spoken = make('span', 'unseen');
  const live = make('button', '', make('span', 'names', make('b', '', 'Live'), status), make('span', 'switch'));
  live.type = 'button';
  live.id = 'live-toggle';
  live.setAttribute('role', 'switch');
  live.setAttribute('aria-checked', 'false');
  say(live, { en: 'Live time and weather in Kalampaka', el: 'Live ώρα και καιρός στην Καλαμπάκα' }, 'aria-label');
  live.addEventListener('click', () => setLive(!watch));
  spoken.setAttribute('role', 'status');
  const tell = (text) => { say(status, text); say(spoken, text === NOW ? { en: '', el: '' } : text); };

  const part = (text, choice) => make('section', '', say(make('div', 'head'), text), choice.el);
  const panel = make('div', '', make('div', 'now', live, spoken), part({ en: 'Time of day', el: 'Ώρα της ημέρας' }, times), part({ en: 'Weather', el: 'Καιρός' }, kinds));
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
    onChange(now.time, now.weather);
  }
  function setTime(t) {
    now.time = view.setTime(t); // redraws the shadows
    times.set(t);
    paint();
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
    live.setAttribute('aria-checked', String(on));
    button.classList.toggle('live', on);
    tell(on ? { en: 'Checking…', el: 'Έλεγχος…' } : NOW);
    if (!on) return;
    watch.timer = setInterval(look, REFRESH, watch);
    look(watch);
  }
  async function look(mine) {
    const t = timeOfDay(Date.now());
    if (t !== now.time) setTime(t);
    let kind;
    try {
      const res = await fetch('/api/weather', { signal: AbortSignal.timeout(10000) });
      kind = res.ok && (await res.json()).weather;
    } catch { /* no connection, or no such address on a plain file server: told below */ }
    if (mine !== watch) return;
    if (WEATHER[kind]) {
      mine.answered = true;
      tell(NOW);
      if (kind !== now.weather) setWeather(kind);
    } else if (!mine.answered) { // the time is right all the same; after a first answer, a miss keeps that one
      tell({ en: 'Only the time: no weather right now', el: 'Μόνο η ώρα: δεν έχουμε καιρό τώρα' });
      if (!mine.told) open(true); // a link with ?weather=live must say why the weather did not change
      mine.told = true;
    }
  }

  if (weather === 'live') setLive(true);
  if (Object.hasOwn(WEATHER, weather ?? '')) setWeather(weather); else paint();
}
