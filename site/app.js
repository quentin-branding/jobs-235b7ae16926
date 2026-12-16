// === Données ===
const $ = id => document.getElementById(id);
const STORE = 'design-jobs-status';
const statuses = JSON.parse(localStorage.getItem(STORE) || '{}');
const LABELS = { todo: 'À voir', applied: 'Postulé', ignored: 'Ignoré' };
const HID = 'design-jobs-hidden-studios';
const hidden = new Set(JSON.parse(localStorage.getItem(HID) || '[]'));
const saveHidden = () => { localStorage.setItem(HID, JSON.stringify([...hidden])); render(); };
let jobs = [];

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const ago = iso => { const h = (Date.now() - new Date(iso)) / 36e5; return h < 1 ? 'à l’instant' : h < 48 ? `il y a ${Math.round(h)} h` : `il y a ${Math.round(h / 24)} j`; };
const isNew = j => (Date.now() - new Date(j.firstSeen)) < 48 * 36e5;

// === Liste des offres ===
function render() {
  const q = norm($('q').value), lv = $('f-level').value, ct = $('f-contract').value, st = $('f-status').value;
  const list = jobs.filter(j => {
    const s = statuses[j.id] || '';
    if (hidden.has(j.company)) return false;
    if (q && !norm(`${j.company} ${j.title} ${j.location}`).includes(q)) return false;
    if (lv && j.level !== lv) return false;
    if (ct && j.contract !== ct) return false;
    if ($('f-new').checked && !isNew(j)) return false;
    if ($('f-remote').checked && !/remote|anywhere|worldwide/i.test(j.location)) return false;
    if (st === 'none') return !s;
    return st ? s === st : s !== 'ignored';
  });
  $('count').textContent = `${list.length} offre${list.length > 1 ? 's' : ''}`;
  const root = $('list'); root.replaceChildren();
  for (const [title, group] of [['Mes studios', list.filter(j => j.star)], ['Autres sources', list.filter(j => !j.star)]]) {
    if (!group.length) continue;
    root.append(el('h2', '', `${title} · ${group.length}`));
    group.forEach(j => root.append(row(j)));
  }
  if (hidden.size) { // studios masqués, avec bouton pour les réafficher
    const box = el('p', 'meta', 'Studios masqués : ');
    for (const c of hidden) { const b = el('button', 'st', `${c} ✕`); b.onclick = () => { hidden.delete(c); saveHidden(); }; box.append(b, ' '); }
    root.append(box);
  }
  if (!list.length) root.append(el('p', 'meta', 'Aucune offre avec ces filtres.'));
}

function row(j) {
  const s = statuses[j.id] || '';
  const r = el('article', `job ${s}`);
  r.append(el('div', 'studio', j.company));
  const t = el('div', 'title', j.title);
  if (isNew(j)) t.append(el('span', 'badge', 'Nouveau'));
  r.append(t, el('div', 'where', j.location || '—'));
  r.append(el('div', 'tags', [j.contract, j.level, ago(j.posted || j.firstSeen)].filter(x => x !== 'Non précisé').join(' · ')));
  const acts = el('div', 'acts');
  const hide = el('button', 'st', 'Masquer le studio'); hide.onclick = () => { hidden.add(j.company); saveHidden(); };
  acts.append(hide);
  for (const k of Object.keys(LABELS)) {
    const b = el('button', `st ${s === k ? 'on' : ''}`, LABELS[k]);
    b.onclick = () => { s === k ? delete statuses[j.id] : (statuses[j.id] = k); localStorage.setItem(STORE, JSON.stringify(statuses)); render(); };
    acts.append(b);
  }
  const a = el('a', 'apply', 'Postuler'); a.href = j.url; a.target = '_blank'; a.rel = 'noopener';
  acts.append(a); r.append(acts);
  return r;
}

// === Santé des sources ===
function renderHealth(h) {
  const order = { error: 0, ok: 1, unsupported: 2 }, names = { ok: 'Fonctionne', error: 'Cassé', unsupported: 'Non supporté' };
  const rows = Object.values(h.sources).sort((a, b) => order[a.status] - order[b.status]);
  const t = el('table'), head = el('tr');
  ['Source', 'État', 'Lues', 'Gardées', 'Dernier succès', 'Détail'].forEach(x => head.append(el('th', '', x)));
  t.append(head);
  for (const s of rows) {
    const tr = el('tr');
    tr.append(el('td', '', s.name), el('td', s.status, names[s.status] || '?'), el('td', '', s.fetched ?? '—'), el('td', '', s.kept ?? '—'),
      el('td', '', s.lastOk ? ago(s.lastOk) : '—'), el('td', '', s.error || s.note || ''));
    t.append(tr);
  }
  $('health').replaceChildren(el('p', 'meta', `Mis à jour ${ago(h.updated)}`), t);
}

// === Démarrage ===
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  $('jobs').hidden = b.dataset.tab !== 'jobs'; $('health').hidden = b.dataset.tab !== 'health';
});
['q', 'f-level', 'f-contract', 'f-status', 'f-new', 'f-remote'].forEach(id => $(id).addEventListener('input', render));
Promise.all([fetch('data/jobs.json').then(r => r.json()), fetch('data/health.json').then(r => r.json())]).then(([d, h]) => {
  jobs = d.jobs; $('updated').textContent = `Mis à jour ${ago(d.updated)}`; render(); renderHealth(h);
}).catch(() => { $('updated').textContent = 'Données indisponibles'; });
