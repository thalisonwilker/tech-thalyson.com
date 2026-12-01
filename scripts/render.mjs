// Geração de HTML a partir de data/events.json.
// Usado por scripts/build.mjs para montar a home e as páginas de cada evento.

export const SITE = 'https://tech.thalyson.com';

export const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ROLE_ORDER = ['palestra', 'organizacao', 'participacao'];
const TILE_LABEL = {
  todos: 'Todos os eventos', palestra: 'Palestras', organizacao: 'Organização', participacao: 'Participação',
};
const CHIP_LABEL = {
  todos: 'Tudo', palestra: 'Palestras', organizacao: 'Organização', participacao: 'Participação',
};

const ICON_PIN = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
const ICON_ARROW = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const ICON_CAL = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>';

export const roleKey = (type = '') => type
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

export const sortEvents = (events) => [...events].sort((a, b) => b.date.localeCompare(a.date));
export const photosOf = (event) => [event.primaryImage, ...(event.images || [])].filter(Boolean);

const dateParts = (iso) => {
  const [year, month, day] = iso.split('-');
  return { year, day, month: MONTHS[Number(month) - 1] };
};

export const dateLabel = (iso) => new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(`${iso}T12:00:00Z`));

/* ---------- Home: eventos ---------- */

function eventCard(event) {
  const role = roleKey(event.type);
  const { year, day, month } = dateParts(event.date);
  const hasPhotos = photosOf(event).length > 0;
  return `
            <li class="event" data-role="${esc(role)}" itemscope itemtype="https://schema.org/Event">
              <div class="stub"><b>${day}</b><span>${month}</span><small>${year}</small></div>
              <div class="ev-body">
                <span class="ev-role">${esc(event.type)}</span>
                <h3 itemprop="name"><a href="/eventos/${esc(event.slug)}/">${esc(event.title)}</a></h3>
                <time class="sr-only" datetime="${esc(event.date)}" itemprop="startDate">${esc(dateLabel(event.date))}</time>
                <p itemprop="description">${esc(event.description)}</p>
                <p class="place" itemprop="location">${ICON_PIN}${esc(event.location)}</p>
                <span class="ev-more" aria-hidden="true">${hasPhotos ? 'Ver detalhes e fotos' : 'Ver detalhes'}${ICON_ARROW}</span>
              </div>
            </li>`;
}

export function renderSummary(events) {
  const years = events.map((event) => Number(event.date.slice(0, 4)));
  const first = Math.min(...years);
  const last = Math.max(...years);
  const span = first === last ? `em ${first}` : `entre ${first} e ${last}`;
  return `${events.length} ${events.length === 1 ? 'evento' : 'eventos'} ${span}. Palestrando, organizando e aprendendo com a comunidade tech.`;
}

export function renderTiles(events) {
  const counts = { todos: events.length };
  for (const role of ROLE_ORDER) counts[role] = events.filter((event) => roleKey(event.type) === role).length;
  const keys = ['todos', ...ROLE_ORDER.filter((role) => counts[role] > 0)];
  const tiles = keys.map((key, index) => `        <button class="tile" type="button" data-filter="${key}" aria-pressed="${index === 0}"><span class="tile-n">${counts[key]}</span><span class="tile-l">${TILE_LABEL[key]}</span></button>`).join('\n');
  return `<div class="tiles" role="group" aria-label="Filtrar eventos por papel">
${tiles}
      </div>
      <p class="count" id="count" role="status" aria-live="polite">Mostrando ${events.length} ${events.length === 1 ? 'evento' : 'eventos'}.</p>`;
}

export function renderTimeline(events) {
  const byYear = new Map();
  for (const event of sortEvents(events)) {
    const year = event.date.slice(0, 4);
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year).push(event);
  }
  const groups = [...byYear].map(([year, list]) => `
        <div class="year" data-year="${year}">
          <h3 class="year-label">${year}</h3>
          <ol class="events">${list.map(eventCard).join('')}
          </ol>
        </div>`).join('\n');
  return `<div class="timeline">${groups}

      </div>`;
}

/* ---------- Home: galeria ---------- */

const SHAPES = ['s-big', 's-tall', '', '', 's-wide', 's-wide'];
const shapeAt = (index) => (index < SHAPES.length ? SHAPES[index] : (index % 5 === 4 ? 's-wide' : ''));

export function galleryItems(events, exists = () => true) {
  const items = [{
    src: '/assets/thalyson-evento.jpg',
    alt: 'Thalyson ao lado de um robô no Startup Summit',
    title: 'Startup Summit',
    place: 'Ao lado de um robô',
    role: 'comunidade',
    label: 'Comunidade',
    extra: 'shot-startup',
  }];
  for (const event of sortEvents(events)) {
    for (const photo of photosOf(event)) {
      if (!exists(photo.src)) continue;
      items.push({
        src: `/${photo.src}`,
        alt: photo.alt,
        title: event.title,
        place: photo.caption || event.location,
        role: roleKey(event.type),
        label: event.type,
        extra: '',
      });
    }
  }
  return items;
}

export function renderGalleryFilters(items) {
  const present = ROLE_ORDER.filter((role) => items.some((item) => item.role === role));
  const keys = ['todos', ...present];
  const chips = keys.map((key, index) => `        <button class="gchip" type="button" data-gf="${key}" aria-pressed="${index === 0}">${CHIP_LABEL[key]}</button>`).join('\n');
  return `<div class="gal-filters" role="group" aria-label="Filtrar fotos por papel">
${chips}
      </div>`;
}

export function renderGalleryTiles(items) {
  const figures = items.map((item, index) => {
    const classes = ['shot', shapeAt(index), item.extra].filter(Boolean).join(' ');
    return `        <figure class="${classes}" data-role="${esc(item.role)}" data-title="${esc(item.title)}" data-place="${esc(item.place)}" data-label="${esc(item.label)}">
          <button class="shot-btn" type="button" aria-label="Ampliar foto: ${esc(item.title)}">
            <img src="${esc(item.src)}" alt="${esc(item.alt)}" loading="lazy" decoding="async" onerror="this.closest('.shot').remove()">
            <span class="shot-cap"><span class="shot-role">${esc(item.label)}</span><strong>${esc(item.title)}</strong><small>${esc(item.place)}</small></span>
          </button>
        </figure>`;
  }).join('\n');
  return `<div class="mosaic" id="mosaic" data-group>
${figures}
      </div>`;
}

/* ---------- Preenchimento dos marcadores do index.html ---------- */

function fill(html, name, content) {
  const pattern = new RegExp(`<!--${name}-->[\\s\\S]*?<!--/${name}-->`);
  if (!pattern.test(html)) throw new Error(`Marcador ${name} ausente em index.html`);
  return html.replace(pattern, () => `<!--${name}-->${content}<!--/${name}-->`);
}

export function fillHome(html, events, { exists } = {}) {
  const items = galleryItems(events, exists);
  const years = events.map((event) => event.date.slice(0, 4));
  let out = html;
  out = fill(out, 'EVENTS_SUMMARY', renderSummary(events));
  out = fill(out, 'EVENTS_TILES', renderTiles(events));
  out = fill(out, 'EVENTS_TIMELINE', renderTimeline(events));
  out = fill(out, 'GALLERY_FILTERS', renderGalleryFilters(items));
  out = fill(out, 'GALLERY_TILES', renderGalleryTiles(items));
  out = fill(out, 'EVENTS_COUNT', String(events.length));
  out = fill(out, 'EVENTS_SINCE', years.sort()[0]);
  return out;
}

/* ---------- Páginas de evento ---------- */

const NAV = `<a href="/#eventos">Eventos</a>
      <a href="/#galeria">Galeria</a>
      <a href="/#pybar">PyBar</a>
      <a href="/#palestras">Palestras</a>
      <a href="/#sobre">Sobre</a>
      <a href="/#foco">Atuação</a>
      <a href="/#videos">Vídeos</a>
      <a class="nav-cta" href="/#contato">Convidar para um evento</a>`;

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">`;

const MENU_SCRIPT = `(function(){var b=document.getElementById('menu-btn'),n=document.getElementById('nav');if(!b||!n)return;b.addEventListener('click',function(){var o=n.classList.toggle('open');b.setAttribute('aria-expanded',String(o))});n.addEventListener('click',function(e){if(e.target.closest('a')){n.classList.remove('open');b.setAttribute('aria-expanded','false')}})})();`;

export function renderEventPage(event) {
  const role = roleKey(event.type);
  const { year, day, month } = dateParts(event.date);
  const photos = photosOf(event);
  const url = `${SITE}/eventos/${event.slug}/`;
  const gallery = photos.map((photo) => `
        <a href="/${esc(photo.src)}" target="_blank" rel="noopener noreferrer">
          <figure><img src="/${esc(photo.src)}" alt="${esc(photo.alt)}" loading="lazy" decoding="async"><figcaption>${esc(photo.caption || photo.alt)}</figcaption></figure>
        </a>`).join('');
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    startDate: event.date,
    eventStatus: 'https://schema.org/EventCompleted',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: event.location },
    description: event.description,
    image: photos.map((photo) => `${SITE}/${photo.src}`),
    organizer: { '@type': 'Person', name: 'Thalyson Wilker', url: `${SITE}/` },
  }).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(event.title)} | thalyson.tech</title>
<meta name="description" content="${esc(event.description)}">
<meta name="author" content="Thalyson Wilker">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#170B26">
<link rel="canonical" href="${url}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="article">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(event.title)} | thalyson.tech">
<meta property="og:description" content="${esc(event.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/${esc(photos[0] ? photos[0].src : 'assets/thalyson-evento.jpg')}">
${FONTS}
<link rel="stylesheet" href="/styles.css">
<script type="application/ld+json">${jsonLd}</script>
</head>
<body>
<a class="skip" href="#conteudo">Pular para o conteúdo</a>

<header class="site-header">
  <div class="wrap bar">
    <a class="logo" href="/" aria-label="thalyson.tech, início">thalyson.tech<span class="cursor" aria-hidden="true"></span></a>
    <button class="menu-btn" id="menu-btn" type="button" aria-expanded="false" aria-controls="nav">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      Menu
    </button>
    <nav class="nav" id="nav" aria-label="Navegação principal">
      ${NAV}
    </nav>
  </div>
</header>

<main id="conteudo">
  <section class="ep-hero" aria-labelledby="ep-title">
    <div class="wrap">
      <a class="ep-back" href="/#eventos"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>Voltar para os eventos</a>
      <div class="ep-grid">
        <div class="ep-copy" data-role="${esc(role)}">
          <span class="ev-role">${esc(event.type)}</span>
          <h1 id="ep-title">${esc(event.title)}</h1>
          <p class="ep-sum">${esc(event.description)}</p>
          <ul class="ep-meta">
            <li>${ICON_CAL}<time datetime="${esc(event.date)}">${esc(dateLabel(event.date))}</time></li>
            <li>${ICON_PIN}${esc(event.location)}</li>
          </ul>
        </div>
        <div class="ep-ticket" data-role="${esc(role)}" aria-hidden="true"><b>${day}</b><span>${month}</span><small>${year}</small></div>
      </div>
    </div>
  </section>

  ${gallery
    ? `<section class="wrap ep-gallery" aria-label="Fotos de ${esc(event.title)}">${gallery}
  </section>`
    : `<section class="wrap"><p class="ep-note">Este registro reúne a minha participação no evento. Fale comigo para conversar sobre essa experiência.</p></section>`}

  <section class="wrap ep-cta">
    <div class="invite">
      <p>Quer essa energia no palco ou nos bastidores do seu evento?</p>
      <a class="btn btn-main" href="/#contato">Falar comigo</a>
    </div>
  </section>
</main>

<footer class="site-footer">
  <div class="wrap">
    <div class="foot">
      <div>
        <a class="logo" href="/" aria-label="thalyson.tech, início">thalyson.tech</a>
        <p class="sign">Raízes paraenses. Pensamento global. Tecnologia com propósito.</p>
      </div>
      <nav aria-label="Redes sociais">
        <a href="https://linkedin.com/in/thalysonwilker" target="_blank" rel="noopener">LinkedIn</a>
        <a href="https://www.instagram.com/itkcah.py" target="_blank" rel="noopener">Instagram</a>
        <a href="https://github.com/thalisonwilker" target="_blank" rel="noopener">GitHub</a>
        <a href="https://www.youtube.com/@pythoncomthalyson/videos" target="_blank" rel="noopener">YouTube</a>
      </nav>
    </div>
    <p class="copy">2026 Thalyson Wilker. Feito em Belém, Pará.</p>
  </div>
</footer>
<script>${MENU_SCRIPT}</script>
</body>
</html>
`;
}
