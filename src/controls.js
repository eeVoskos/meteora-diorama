// Pieces of the bottom control bar: on/off chips and segmented choices, with captions that follow the label language.
let lang = 'en';
const said = []; // [node, { en, el }, attribute or undefined for the text]
const put = (node, text, attr) => (attr ? node.setAttribute(attr, text[lang]) : (node.textContent = text[lang]));

export function say(node, text, attr) { // saying something new on the same node replaces what it said before
  const old = said.find((s) => s[0] === node && s[2] === attr);
  if (old) old[1] = text; else said.push([node, text, attr]);
  put(node, text, attr);
  return node;
}
export function setCaptionLang(l) { lang = l; for (const s of said) put(...s); }

function button() {
  const b = document.createElement('button');
  b.type = 'button';
  return b;
}

// On/off chip (aria-pressed). `lead` is an optional node shown before the caption.
export function toggle(text, onChange, { id, lead, on = false } = {}) {
  const b = button();
  if (id) b.id = id;
  b.className = 'chip';
  b.setAttribute('aria-pressed', String(on));
  if (lead) b.append(lead);
  b.append(say(document.createElement('span'), text));
  b.addEventListener('click', () => {
    const now = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(now));
    onChange(now);
  });
  return b;
}

// Line icons of the buttons, 24 units square.
const ICON = {
  pin: 'M12 21c-4-4.2-6.5-7.6-6.5-11a6.5 6.5 0 0 1 13 0c0 3.4-2.5 6.8-6.5 11zM12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z',
  leaf: 'M5.5 18.5C4 10 9 4.5 19.5 4.5 20 15 14 20 5.5 18.5zM4 20l9.5-9.5',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  muted: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9.3a4 4 0 0 1 0 5.4M18.2 6.8a7.5 7.5 0 0 1 0 10.4',
};
export function icon(name) {
  const s = document.createElement('span');
  s.className = 'icon';
  s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[name]}"/></svg>`;
  return s;
}

// Radio group of buttons: one tab stop, arrow keys move and choose, Space/Enter choose.
// options: [{ value, text: { en, el }, lead: a node shown before the caption }]
export function segmented(name, options, value, onChange) {
  const g = document.createElement('div');
  g.className = 'seg';
  g.setAttribute('role', 'radiogroup');
  say(g, name, 'aria-label');
  const btns = options.map((o) => {
    const b = button();
    b.setAttribute('role', 'radio');
    b.dataset.value = o.value;
    b.append(o.lead, say(document.createElement('span'), o.text));
    b.addEventListener('click', () => pick(o.value, true));
    return b;
  });
  function pick(v, fire) {
    for (const b of btns) {
      const on = b.dataset.value === v;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    const changed = v !== value;
    value = v;
    if (fire && changed) onChange(v);
  }
  g.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = btns.findIndex((b) => b.dataset.value === value);
    const next = btns[(i + d + btns.length) % btns.length];
    next.focus();
    pick(next.dataset.value, true);
  });
  g.append(...btns);
  pick(value, false);
  return { el: g, set: (v) => pick(v, false), focus: () => btns.find((b) => b.tabIndex === 0).focus() };
}
