import { createHash } from 'node:crypto';
export const UA = 'Mozilla/5.0 (compatible; design-jobs-aggregator)';
// Navigateur automatisé (pour les sites chargés par JavaScript). Chargé seulement si besoin.
let browser, active = 0; const waiting = [];
export async function renderPage(url) {
  while (active >= 3) await new Promise(r => waiting.push(r)); // 3 pages à la fois maximum
  active++;
  try {
    const { chromium } = await import('playwright');
    browser ??= await chromium.launch();
    const page = await browser.newPage({ userAgent: UA_BROWSER });
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(3000);
      return await page.content();
    } finally { await page.close(); }
  } finally { active--; waiting.shift()?.(); }
}
export const closeBrowser = async () => { if (browser) await browser.close(); };
const UA_BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

export async function get(url, asJson = false, render = false) {
  if (render && !asJson) return renderPage(url);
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
