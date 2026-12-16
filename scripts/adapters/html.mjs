// Lecteur générique: liste d'offres dans une page web (liens commençant par hrefPrefix)
import { get, segments } from '../lib/util.mjs';
const CITIES = ['new york', 'los angeles', 'san francisco', 'london', 'paris', 'berlin', 'amsterdam', 'barcelona', 'sydney', 'singapore', 'saigon', 'toronto', 'melbourne', 'dubai', 'mumbai', 'remote'];
const human = s => s.replace(/^\d+-/, '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

export async function html(s) {
  const page = await get(s.url, false, s.render);
  const out = new Map();
  for (const m of page.matchAll(/<a\s[^>]*href="([^"#?]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const url = new URL(m[1], s.url);
    const rest = url.pathname.slice(s.hrefPrefix.length);
    if (!url.pathname.startsWith(s.hrefPrefix) || rest.length < 3 || rest.includes('/')) continue;
    const segs = segments(m[2]).filter(x => !/^(apply|→|view|read more)/i.test(x));
    let title = segs[0], location = '', contractText = '';
    if (title) {
      const loc = segs.slice(1).find(x => !/full|part|contract|freelance|permanent/i.test(x));
      location = (loc || '').split('·')[0].trim();
      contractText = segs.slice(1).join(' ');
    } else { // lien sans texte: on déduit du nom dans l'adresse
      let slug = rest.replace(/^\d+-/, '');
      const city = CITIES.find(c => slug.endsWith(c.replace(' ', '-')));
      if (city) { location = human(city); slug = slug.slice(0, -city.length - 1); }
      title = human(slug);
    }
    if (!out.has(url.href)) out.set(url.href, { title, location: location || s.defaultLocation || '', url: url.href, contractText });
  }
  if (!out.size) throw new Error('aucune offre trouvée (page changée ?)');
  return [...out.values()];
}
