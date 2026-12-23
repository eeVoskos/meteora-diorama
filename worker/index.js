// GET /api/weather: the weather in Kalampaka this hour, from the WeatherXM Pro forecast. It runs on the server so the API key
// stays secret; everything else on the site is a static file and never reaches this script.
const CELL = '871ed3b11ffffff'; // H3 cell that holds the model's origin
const KEEP = 3600; // s a forecast is reused: visitors share one call an hour, so they cannot use up the key's monthly quota
const RETRY = 60; // s before a failed call is tried again, for the same reason

// The forecast's icon name as one of the page's kinds of weather, or null.
export function conditions(icon) {
  if (!icon || icon === 'not-available') return null;
  if (/snow|sleet/.test(icon)) return 'snow';
  if (/rain|drizzle|thunder|hail/.test(icon)) return 'rain';
  return /^(overcast|extreme|cloudy|fog)/.test(icon) ? 'cloudy' : 'sun'; // partly-cloudy counts as sun
}

export function iconAt(days, now) {
  return days.flatMap((d) => d.hourly).find((h) => now - Date.parse(h.timestamp) >= 0 && now - Date.parse(h.timestamp) < 36e5)?.icon;
}

// The last forecast, { days, until }. Cloudflare drops a Worker's memory whenever it likes, so the cache keeps a copy.
let memory = { until: 0 };

async function forecast(key, origin, ctx) {
  if (Date.now() < memory.until) return memory.days;
  const stored = `${origin}/api/weather/forecast`; // only a name in the cache, not a route
  const hit = await caches.default.match(stored);
  if (hit) return (memory = await hit.json()).days;
  const keep = (days, s) => {
    memory = { days, until: Date.now() + s * 1000 };
    ctx.waitUntil(caches.default.put(stored, Response.json(memory, { headers: { 'cache-control': `max-age=${s}` } })));
  };
  const day = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Athens' }); // YYYY-MM-DD
  try {
    const res = await fetch(`https://pro.weatherxm.com/api/v1/cells/${CELL}/forecast/wxmv1?from=${day(Date.now())}&to=${day(Date.now() + 864e5)}&include=hourly`,
      { headers: { 'X-API-KEY': key }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`WeatherXM Pro answered ${res.status}`);
    const days = await res.json();
    keep(days, KEEP);
    return days;
  } catch (e) {
    keep([], RETRY); // no days: read back as "no forecast"
    throw e;
  }
}

export default {
  async fetch(request, env, ctx) {
    const { pathname, origin, hostname } = new URL(request.url);
    if (pathname !== '/api/weather') return new Response('Not found', { status: 404 });
    // Cloudflare documents a working cache only for custom domains, and without it every request would spend a call.
    if (hostname.endsWith('.workers.dev')) return Response.json({ error: 'Live weather is only on the main address' }, { status: 503 });
    if (!env.WEATHERXM_API_KEY) return Response.json({ error: 'No weather key is set' }, { status: 503 });
    try {
      const weather = conditions(iconAt(await forecast(env.WEATHERXM_API_KEY, origin, ctx), Date.now()));
      if (!weather) throw new Error('No forecast for this hour');
      return Response.json({ weather }, { headers: { 'cache-control': 'max-age=300' } });
    } catch (e) {
      console.error(e.message);
      return Response.json({ error: 'The weather is not available' }, { status: 502 });
    }
  },
};
