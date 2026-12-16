// === RÈGLES DE FILTRAGE (modifier ici pour changer ce qui est gardé) ===
const INCLUDE = /designer|design director|art director|directeur artistique|directrice artistique|graphiste|\bDA\b/i;
const EXCLUDE = /\b(ux|ui|product|service|interaction|experience|motion|animat\w*|3d|vfx|intern|internship|stage|stagiaire|apprenti\w*|alternan\w*|senior|sr\.?|lead|principal|head|staff|vp|chief|executive|interior|fashion|textile|jewel\w*|footwear|hardware|industrial|game|sound|web|front[- ]?end|software|data|engineer\w*|manager|responsable|content|ict|learning|instructional|clinical|research|systems|creative director)\b/i;
const EXCLUDE_LEVEL_HINT = /senior|lead|head|principal/i;

export function keep({ title, levelHint = '', contractText = '' }) {
  if (!INCLUDE.test(title) || EXCLUDE.test(title)) return false;
  if (EXCLUDE_LEVEL_HINT.test(levelHint)) return false;
  if (/intern|stage|apprenti|alternan/i.test(contractText)) return false;
  return true;
}

export function level(title, hint = '') {
  const t = `${title} ${hint}`;
  if (/design director/i.test(t)) return 'Design Director';
  if (/art director|directeur artistique|directrice artistique|\bDA\b/i.test(t)) return 'DA';
  if (/junior|\bjr\b|graduate|entry|assistant|débutant/i.test(t)) return 'Junior';
  if (/mid[- ]?weight|\bmid\b|middle|confirmé|intermediate/i.test(t)) return 'Midweight';
  return 'Non précisé';
}

export function contract(...texts) {
  const t = texts.join(' ');
  if (/freelance|contractor|indépendant/i.test(t)) return 'Freelance';
  if (/contract|cdd|fixed.term|temporary|temporaire/i.test(t)) return 'CDD';
  if (/full[- _]?time|cdi|permanent/i.test(t)) return 'CDI';
  return 'Non précisé';
}

// === Zones exclues (lieux) ===
const ASIA = /\b(asia|apac|india|mumbai|delhi|bangalore|bengaluru|hyderabad|pune|chennai|china|shanghai|beijing|shenzhen|guangzhou|hong kong|taiwan|taipei|japan|tokyo|osaka|korea|seoul|singapore|vietnam|saigon|ho chi minh|hanoi|thailand|bangkok|malaysia|kuala lumpur|indonesia|jakarta|bali|philippines|manila|pakistan|bangladesh|sri lanka|nepal)\b/i;
export const excludedLocation = loc => ASIA.test(loc || '');
