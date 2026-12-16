import { get, clean } from '../lib/util.mjs';
import { html } from './html.mjs';
const tag = (x, t) => (x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || '';

export async function greenhouse(s) {
  const d = await get(`https://boards-api.greenhouse.io/v1/boards/${s.board}/jobs`, true);
  return d.jobs.map(j => ({ title: j.title, location: j.location?.name || '', url: j.absolute_url, posted: j.first_published || j.updated_at }));
}

export async function teamtailor(s) {
  const xml = await get(`https://${s.slug}.teamtailor.com/jobs.rss`);
  return xml.split('<item>').slice(1).map(x => ({
    title: clean(tag(x, 'title')), url: clean(tag(x, 'link')), posted: clean(tag(x, 'pubDate')),
    location: clean(tag(x, 'tt:locations').match(/<tt:city>([\s\S]*?)<\/tt:city>/)?.[1] || ''),
  }));
}

export async function lever(s) {
  const d = await get(`https://api.lever.co/v0/postings/${s.slug}?mode=json`, true);
  return d.map(j => ({ title: j.text, location: j.categories?.location || '', url: j.hostedUrl, posted: j.createdAt, contractText: j.categories?.commitment || '' }));
}

export async function ashby(s) {
  const d = await get(`https://api.ashbyhq.com/posting-api/job-board/${s.slug}`, true);
  return d.jobs.map(j => ({ title: j.title, location: j.location || '', url: j.jobUrl, posted: j.publishedAt, contractText: j.employmentType || '' }));
}

// Studio ajouté via studios.txt: on repère le système de recrutement dans l'adresse ou dans la page
export async function auto(s) {
  const text = s.url + ' ' + await get(s.url);
  const found = [
    [greenhouse, /greenhouse\.io\/(?:embed\/job_board\?for=)?([\w-]+)/i, 'board'],
    [lever, /jobs\.lever\.co\/([\w-]+)/i, 'slug'],
    [ashby, /jobs\.ashbyhq\.com\/([\w-]+)/i, 'slug'],
    [teamtailor, /([\w-]+)\.teamtailor\.com/i, 'slug'],
    [workable, /apply\.workable\.com\/([\w-]+)/i, 'slug'],
    [recruitee, /([\w-]+)\.recruitee\.com/i, 'slug'],
  ].map(([fn, re, key]) => [fn, text.match(re)?.[1], key]).find(x => x[1] && !['embed', 'jobs'].includes(x[1]));
  if (!found) return autoHtml(s.url, text);
  return found[0]({ [found[2]]: found[1] });
}

// Site sur mesure (type Koto): on cherche le dossier qui contient le plus de liens « offre » (/careers/xxx, /jobs/xxx…)
async function autoHtml(url, page) {
  const JOBISH = /career|job|join|opening|position|role|vacanc|work-with|recrut|carri|rejoin|talent|offre/i;
  const groups = {};
  for (const m of page.matchAll(/<a\s[^>]*href="([^"#?]+)"/g)) {
    let u; try { u = new URL(m[1], url); } catch { continue; }
    const dir = u.pathname.replace(/[^/]*$/, ''), leaf = u.pathname.slice(dir.length);
    if (u.host.replace('www.', '') !== new URL(url).host.replace('www.', '') || !leaf || dir === '/' || !JOBISH.test(dir)) continue;
    (groups[dir] ??= new Set()).add(u.pathname);
  }
  const best = Object.entries(groups).sort((a, b) => b[1].size - a[1].size)[0];
  if (!best) throw new Error('page non reconnue: ni système de recrutement connu, ni liste d\'offres dans le HTML (site chargé par JavaScript ?)');
  return html({ url, hrefPrefix: best[0] });
}

export async function workable(s) {
  const d = await get(`https://apply.workable.com/api/v1/widget/accounts/${s.slug}`, true);
  return (d.jobs || []).map(j => ({ title: j.title, location: [j.city, j.country].filter(Boolean).join(', '), url: j.url || j.shortlink, posted: j.published_on, contractText: j.employment_type || '' }));
}

export async function recruitee(s) {
  const d = await get(`https://${s.slug}.recruitee.com/api/offers/`, true);
  return (d.offers || []).map(j => ({ title: j.title, location: [j.city, j.country].filter(Boolean).join(', '), url: j.careers_url, posted: j.published_at, contractText: j.employment_type_code || '' }));
}
