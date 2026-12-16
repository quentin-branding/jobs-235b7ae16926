import { createHash } from 'node:crypto';
export const UA = 'Mozilla/5.0 (compatible; design-jobs-aggregator)';
export async function get(url, asJson = false) {
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return asJson ? r.json() : r.text();
}
export const decode = s => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
export const clean = s => decode(s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
export const hash = s => createHash('sha1').update(s).digest('hex').slice(0, 12);
export const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// Segments de texte d'un bloc HTML: "<b>A</b><i>B</i>" -> ["A","B"]
export const segments = html => [...new Set(decode(html.replace(/<[^>]+>/g, '|')).split('|').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean))];
