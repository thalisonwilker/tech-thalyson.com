// Helpers compartilhados entre render.mjs (HTML) e seo.mjs (camada para buscadores e IAs).

export const SITE = 'https://tech.thalyson.com';
export const PERSON_ID = `${SITE}/#person`;
export const OG_IMAGE = { path: 'assets/og-card.png', width: 1200, height: 630 };
export const OG_ALT = 'Thalyson Wilker, desenvolvedor e palestrante. Raízes paraenses. Pensamento global. Tecnologia com propósito.';

export const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const roleKey = (type = '') => type
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

export const sortEvents = (events) => [...events].sort((a, b) => b.date.localeCompare(a.date));
export const photosOf = (event) => [event.primaryImage, ...(event.images || [])].filter(Boolean);

export const dateParts = (iso) => {
  const [year, month, day] = iso.split('-');
  return { year, day, month: MONTHS[Number(month) - 1] };
};

export const dateLabel = (iso) => new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(`${iso}T12:00:00Z`));

export const monthYear = (iso) => new Intl.DateTimeFormat('pt-BR', {
  month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(`${iso}T12:00:00Z`));

export const eventUrl = (event) => `${SITE}/eventos/${event.slug}/`;
export const eventMarkdownUrl = (event) => `${SITE}/eventos/${event.slug}/index.md`;

// Corta no limite de palavras, para descrições de meta tags.
export function clip(text, max = 158) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\-\s]+$/, '')}…`;
}

// Garante pontuação final, porque algumas descrições em events.json não terminam com ponto.
export const sentence = (text = '') => {
  const clean = String(text).trim();
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`;
};
