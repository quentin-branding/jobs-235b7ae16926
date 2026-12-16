import { get, clean, segments } from '../lib/util.mjs';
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

// Studio ajouté via studios.txt: on repère le système de recrutement, sinon la liste d'offres dans la page.
// Si la page n'est pas une page carrières (ex: accueil), on suit les liens « carrières » (1 niveau).
export const auto = s => tryPage(s.url, !!s.render, true);

const ATS = [
  [greenhouse, /greenhouse\.io\/(?:embed\/job_board\?for=)?([\w-]+)/i, 'board'],
  [lever, /jobs\.lever\.co\/([\w-]+)/i, 'slug'],
  [ashby, /jobs\.ashbyhq\.com\/([\w-]+)/i, 'slug'],
  [teamtailor, /([\w-]+)\.teamtailor\.com/i, 'slug'],
  [workable, /apply\.workable\.com\/([\w-]+)/i, 'slug'],
  [recruitee, /([\w-]+)\.recruitee\.com/i, 'slug'],
];
const JOBISH = /career|job|join|opening|position|role|vacanc|work-with|recrut|carri|rejoin|talent|offre|hiring/i;

async function tryPage(url, render, follow) {
  const page = await get(url, false, render);
  const text = url + ' ' + page;
  const found = ATS.map(([fn, re, key]) => [fn, text.match(re)?.[1], key]).find(x => x[1] && !['embed', 'jobs', 'j'].includes(x[1]));
  if (found) return found[0]({ [found[2]]: found[1] });
  try { return await autoHtml(url, page, render); } catch (e) {
    if (!follow) throw e;
    const links = new Set();
    for (const m of page.matchAll(/<a\s[^>]*href="([^"#]+)"[^>]*>([\s\S]{0,80}?)<\/a>/g)) {
      try { const u = new URL(m[1], url); if ((JOBISH.test(u.pathname) || /^\s*(careers?|jobs?|join us|join|work with us|carrières|recrutement|rejoignez-nous)\s*$/i.test(m[2].replace(/<[^>]+>/g, ''))) && u.href !== url) links.add(u.href.split('#')[0]); } catch {}
    }
    for (const u of [...links].slice(0, 3)) { try { return await tryPage(u, render, false); } catch {} }
    throw e;
  }
}

// Site sur mesure (type Koto): on cherche le dossier qui contient le plus de liens « offre » (/careers/xxx…)
async function autoHtml(url, page, render) {
  const groups = {};
  for (const m of page.matchAll(/<a\s[^>]*href="([^"#?]+)"/g)) {
    let u; try { u = new URL(m[1], url); } catch { continue; }
    const dir = u.pathname.replace(/[^/]*$/, ''), leaf = u.pathname.slice(dir.length);
    if (u.host.replace('www.', '') !== new URL(url).host.replace('www.', '') || !leaf || dir === '/' || !JOBISH.test(dir)) continue;
    (groups[dir] ??= new Set()).add(u.pathname);
  }
  const best = Object.entries(groups).sort((a, b) => b[1].size - a[1].size)[0];
  if (!best) return anchorJobs(url, page);
  return html({ url, hrefPrefix: best[0], render });
}

// Dernier recours: tout lien dont le texte ressemble à un intitulé de poste (liens vers un autre site compris)
const JOBWORD = /designer|director|artist|strateg|manager|producer|developer|engineer|coordinator|copywriter|illustrator|animator|assistant|graphiste|directeur|directrice|chargé|responsable|stagiaire|intern\b|freelance|lead\b/i;
function anchorJobs(url, page) {
  const out = new Map();
  const start = page.search(/open positions|openings|current vacancies|postes ouverts|offres d.emploi|we.re hiring|join us|rejoignez/i); // on ne lit que ce qui suit ce titre
  for (const m of page.slice(Math.max(0, start)).matchAll(/<a\s[^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const segs = segments(m[2]);
    if (!segs[0] || segs[0].length > 100 || !JOBWORD.test(segs[0]) || /^(mailto|tel):/.test(m[1]) || /linkedin\.com\/(posts|pulse|feed)|instagram\.com|twitter\.com|facebook\.com/.test(m[1])) continue;
    let u; try { u = new URL(m[1], url); } catch { continue; }
    out.set(u.href, { title: segs[0], location: segs[1] || '', url: u.href, contractText: segs.slice(1).join(' ') });
  }
  if (!out.size) throw new Error("aucune offre lisible sur la page (liste absente, vide ou chargée autrement)");
  return [...out.values()];
}

export async function workable(s) {
  const d = await get(`https://apply.workable.com/api/v1/widget/accounts/${s.slug}`, true);
  return (d.jobs || []).map(j => ({ title: j.title, location: [j.city, j.country].filter(Boolean).join(', '), url: j.url || j.shortlink, posted: j.published_on, contractText: j.employment_type || '' }));
}

export async function recruitee(s) {
  const d = await get(`https://${s.slug}.recruitee.com/api/offers/`, true);
  return (d.offers || []).map(j => ({ title: j.title, location: [j.city, j.country].filter(Boolean).join(', '), url: j.careers_url, posted: j.published_at, contractText: j.employment_type_code || '' }));
}
