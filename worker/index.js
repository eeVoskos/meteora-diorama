// GET /api/weather: the weather in Kalampaka this hour, from the WeatherXM Pro forecast. It runs on the server so the API key
// stays secret; everything else on the site is a static file and never reaches this script.
const CELL = '871ed3b11ffffff'; // H3 cell that holds the model's origin
const KEEP = 3 * 3600; // s a forecast is reused: visitors share a few calls a day, so they cannot use up the key's monthly quota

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

async function forecast(key, origin, ctx) {
  const stored = `${origin}/api/forecast`; // only a name in the cache, not a route
  const hit = await caches.default.match(stored);
  if (hit) return hit.json();
  const day = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Athens' }); // YYYY-MM-DD
  const res = await fetch(`https://pro.weatherxm.com/api/v1/cells/${CELL}/forecast/wxmv1?from=${day(Date.now())}&to=${day(Date.now() + 864e5)}&include=hourly`,
    { headers: { 'X-API-KEY': key }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`WeatherXM Pro answered ${res.status}`);
  const days = await res.json();
  ctx.waitUntil(caches.default.put(stored, Response.json(days, { headers: { 'cache-control': `max-age=${KEEP}` } })));
  return days;
}

export default {
  async fetch(request, env, ctx) {
    const { pathname, origin } = new URL(request.url);
    if (pathname !== '/api/weather') return new Response('Not found', { status: 404 });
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
