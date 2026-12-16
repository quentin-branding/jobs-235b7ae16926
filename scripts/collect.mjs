// Collecte toutes les sources, filtre, dédoublonne, retire les offres disparues.
// Sortie: site/data/jobs.json (offres) et site/data/health.json (santé des sources)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { greenhouse, teamtailor, lever, ashby, workable, recruitee, auto } from './adapters/ats.mjs';
import { html } from './adapters/html.mjs';
import * as boards from './adapters/boards.mjs';
import { keep, level, contract, excludedLocation } from './lib/filter.mjs';
import { hash, norm, closeBrowser } from './lib/util.mjs';

const JOBS = 'site/data/jobs.json', HEALTH = 'site/data/health.json';
const read = (f, d) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : d);
const { sources } = JSON.parse(readFileSync('sources.json', 'utf8'));
// Studios ajoutés à la main dans studios.txt (« Nom | URL »)
for (const line of readFileSync('studios.txt', 'utf8').split('\n')) {
  const [name, url, kind] = line.split('|').map(x => x.trim()); // 3e colonne: autre et/ou js (site chargé par JavaScript)
  if (name && url && !name.startsWith('#')) sources.push({ id: 'x-' + name.toLowerCase().replace(/\W+/g, '-'), name, type: 'auto', url, star: !/autre/.test(kind), render: /js/.test(kind) });
}
const prevJobs = read(JOBS, { jobs: [] }).jobs, prevHealth = read(HEALTH, { sources: {} }).sources;
const MAX_AGE_DAYS = 90; // les offres plus vieilles disparaissent
const firstRun = !existsSync(JOBS), now = new Date();

const fetchers = {
  greenhouse, teamtailor, lever, ashby, workable, recruitee, auto, html,
  board: s => boards[s.adapter](s),
};

const health = {}, fresh = new Map(); // fresh: sourceId -> offres
await Promise.all(sources.map(async s => {
  const h = health[s.id] = { name: s.name, type: s.type, star: !!s.star, note: s.note || '', ...(prevHealth[s.id] || {}) };
  if (s.type === 'none') { h.status = 'unsupported'; h.error = s.reason; return; }
  const due = h.status !== 'ok' || !h.lastFetch || (now - new Date(h.lastFetch)) / 36e5 >= (s.everyHours || 1) - 0.1;
  if (!due) return;
  const t0 = Date.now();
  try {
    const raw = await fetchers[s.type](s);
    fresh.set(s.id, raw.map(r => ({ ...r, company: r.company || s.name })));
    Object.assign(h, { status: 'ok', error: '', lastFetch: now.toISOString(), lastOk: now.toISOString(), fetched: raw.length, ms: Date.now() - t0 });
  } catch (e) {
    Object.assign(h, { status: 'error', error: String(e.message || e), lastFetch: now.toISOString() });
  }
}));

// Offres: nouvelles si source rafraîchie, sinon anciennes conservées
const prevById = new Map(prevJobs.map(j => [j.id, j]));
const candidates = [];
for (const s of sources) {
  if (s.type === 'none') continue;
  if (fresh.has(s.id)) {
    for (const r of fresh.get(s.id)) {
      if (!keep(r) || excludedLocation(r.location)) continue;
      const url = r.url.split('?')[0], id = hash(url), old = prevById.get(id);
      const posted = r.posted && !isNaN(new Date(r.posted)) ? new Date(r.posted).toISOString() : '';
      candidates.push({
        id, source: s.id, star: !!s.star, company: r.company, title: r.title.trim(), location: r.location || '',
        contract: contract(r.contractText, r.title), level: level(r.title, r.levelHint), url, posted,
        // 1er lancement: pas de badge "Nouveau" sur l'existant (on recule la date de 3 jours)
        firstSeen: old?.firstSeen || (firstRun ? new Date(now - 72 * 36e5).toISOString() : now.toISOString()),
      });
    }
  } else candidates.push(...prevJobs.filter(j => j.source === s.id)); // source en panne ou pas due: on garde
  health[s.id].kept = candidates.filter(j => j.source === s.id).length;
}

// Dédoublonnage (sources listées dans l'ordre: studios d'abord, boards ensuite)
const seen = new Set(), jobs = [];
for (const j of candidates) {
  if ((now - new Date(j.posted || j.firstSeen)) / 864e5 > MAX_AGE_DAYS || excludedLocation(j.location)) continue; // s'applique aussi aux offres conservées
  const k = [norm(j.company), norm(j.title), norm(j.location.split(/[,·]/)[0])].join('|');
  if (seen.has(j.id) || seen.has(k)) continue;
  seen.add(j.id); seen.add(k); jobs.push(j);
}
jobs.sort((a, b) => b.star - a.star || b.firstSeen.localeCompare(a.firstSeen));

writeFileSync(JOBS, JSON.stringify({ updated: now.toISOString(), jobs }, null, 1));
writeFileSync(HEALTH, JSON.stringify({ updated: now.toISOString(), sources: health }, null, 1));
await closeBrowser();
const bad = Object.values(health).filter(h => h.status === 'error');
console.log(`${jobs.length} offres, ${bad.length} sources en erreur`);
for (const [id, h] of Object.entries(health)) console.log(id.padEnd(13), (h.status || '?').padEnd(11), `fetched=${h.fetched ?? '-'} kept=${h.kept ?? '-'}`, h.error || '');
