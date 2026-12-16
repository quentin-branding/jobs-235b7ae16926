// Job boards design / remote
import { get, clean, segments } from '../lib/util.mjs';
const tag = (x, t) => (x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || '';
const after = (segs, label) => { const i = segs.findIndex(x => x.toLowerCase() === label); return i >= 0 ? segs[i + 1] || '' : ''; };

export async function remotive() {
  const d = await get('https://remotive.com/api/remote-jobs?category=design', true);
  return d.jobs.map(j => ({ title: j.title, company: j.company_name, url: j.url, posted: j.publication_date, location: `Remote · ${j.candidate_required_location || 'Monde'}`, contractText: j.job_type }));
}
export async function wwr() {
  const xml = await get('https://weworkremotely.com/categories/remote-design-jobs.rss');
  return xml.split('<item>').slice(1).map(x => {
    const [company, ...t] = clean(tag(x, 'title')).split(': ');
    return { title: t.join(': '), company, url: clean(tag(x, 'link')), posted: clean(tag(x, 'pubDate')), location: `Remote · ${clean(tag(x, 'region')) || 'Monde'}`, contractText: clean(tag(x, 'type')) };
  });
}
export async function remoteok() {
  const d = (await get('https://remoteok.com/api', true)).slice(1);
  return d.map(j => ({ title: j.position, company: j.company, url: j.url, posted: j.date, location: `Remote · ${j.location || 'Monde'}` }));
}
export async function ifyoucould() {
  const page = await get('https://www.ifyoucouldjobs.com/');
  const jobs = [...page.matchAll(/<a\s[^>]*href="(\/jobs\/\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => {
    const s = segments(m[2]);
    return { title: s[0], company: s[1], url: new URL(m[1], 'https://www.ifyoucouldjobs.com').href, location: after(s, 'location'), levelHint: after(s, 'level'), contractText: after(s, 'contract type') };
  });
  if (!jobs.length) throw new Error('aucune offre trouvée (page changée ?)');
  return jobs;
}
export async function creativeboom() {
  const page = await get('https://www.creativeboom.com/jobs/');
  const jobs = [...page.matchAll(/<a\s[^>]*href="(\/jobs\/[^"]+\/)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => {
    const s = segments(m[2]), i = s.indexOf('View job');
    const meta = s.slice(i + 1).filter(x => x !== '•');
    return { title: s[0], company: s[2], url: new URL(m[1], 'https://www.creativeboom.com').href, contractText: meta[0] || '', location: [meta[2], meta[1]].filter(Boolean).join(' · ') };
  }).filter(j => j.company);
  if (!jobs.length) throw new Error('aucune offre trouvée (page changée ?)');
  return jobs;
}
