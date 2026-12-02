// Camada para buscadores e IAs: JSON-LD, sitemap, llms.txt, llms-full.txt e markdown dos eventos.
// Tudo sai de data/events.json e data/profile.json, então nada precisa ser atualizado à mão.

import {
  SITE, PERSON_ID, OG_IMAGE, OG_ALT, esc, roleKey, sortEvents, photosOf, dateLabel, monthYear,
  eventUrl, eventMarkdownUrl, sentence,
} from './common.mjs';

const ROLE_PROP = { palestra: 'performer', organizacao: 'organizer', participacao: 'attendee' };

/* ---------- JSON-LD ---------- */

export const jsonLdScript = (data) => `<script type="application/ld+json">${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}</script>`;

export function personNode(profile) {
  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: profile.name,
    url: `${SITE}/`,
    image: `${SITE}/${profile.image}`,
    jobTitle: profile.jobTitle,
    description: profile.summary,
    address: {
      '@type': 'PostalAddress',
      addressLocality: profile.location.city,
      addressRegion: profile.location.region,
      addressCountry: profile.location.country,
    },
    knowsAbout: profile.knowsAbout,
    sameAs: [profile.links.github, profile.links.linkedin, profile.links.instagram, profile.youtubeChannel],
  };
}

export function faqItems(events, profile) {
  const sorted = sortEvents(events);
  const years = sorted.map((event) => event.date.slice(0, 4));
  const span = years[0] === years.at(-1) ? `Em ${years[0]}` : `Entre ${years.at(-1)} e ${years[0]}`;
  const list = sorted
    .map((event) => `${event.title} (${event.type.toLowerCase()}, ${monthYear(event.date)}, ${event.location})`)
    .join('; ');
  const talks = profile.talks.map((talk) => talk.title).join(', ');
  return [
    { q: 'Quem é Thalyson Wilker?', a: profile.summary },
    {
      q: 'Em quais eventos de tecnologia Thalyson Wilker já esteve?',
      a: `${span}, ${sorted.length} ${sorted.length === 1 ? 'evento' : 'eventos'}: ${list}.`,
    },
    { q: 'Sobre o que Thalyson Wilker fala em palestras?', a: `Os temas incluem ${talks}. Cada um tem descrição na seção Palestras do site.` },
    { q: 'O que são o PyBar e os afters?', a: profile.pybar },
    {
      q: 'Como convidar Thalyson Wilker para um evento?',
      a: `O caminho mais rápido é pelo LinkedIn (${profile.links.linkedin}). Palestras, organização de eventos, colaborações e conversas sobre Python e IA são bem-vindas.`,
    },
    {
      q: 'Onde assistir aos vídeos de Thalyson Wilker?',
      a: `No canal Python com Thalyson, no YouTube: ${profile.links.youtube}.`,
    },
  ];
}

export function homeGraph(events, profile) {
  const sorted = sortEvents(events);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE}/#website`,
        url: `${SITE}/`,
        name: 'thalyson.tech',
        description: profile.summary,
        inLanguage: 'pt-BR',
        publisher: { '@id': PERSON_ID },
      },
      {
        '@type': 'ProfilePage',
        '@id': `${SITE}/#profile`,
        url: `${SITE}/`,
        name: `${profile.name} | desenvolvedor e palestrante`,
        inLanguage: 'pt-BR',
        isPartOf: { '@id': `${SITE}/#website` },
        mainEntity: { '@id': PERSON_ID },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: `${SITE}/${OG_IMAGE.path}`,
          width: OG_IMAGE.width,
          height: OG_IMAGE.height,
          caption: OG_ALT,
        },
      },
      personNode(profile),
      {
        '@type': 'ItemList',
        '@id': `${SITE}/#eventos`,
        name: `Eventos de tecnologia de ${profile.name}`,
        itemListOrder: 'https://schema.org/ItemListOrderDescending',
        numberOfItems: sorted.length,
        itemListElement: sorted.map((event, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: eventUrl(event),
          name: event.title,
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE}/#faq`,
        inLanguage: 'pt-BR',
        mainEntity: faqItems(events, profile).map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  };
}

export function eventGraph(event, profile) {
  const role = roleKey(event.type);
  const photos = photosOf(event);
  const node = {
    '@type': 'Event',
    '@id': `${eventUrl(event)}#evento`,
    name: event.title,
    description: event.description,
    startDate: event.date,
    inLanguage: 'pt-BR',
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: event.location, address: event.location },
    url: eventUrl(event),
    mainEntityOfPage: eventUrl(event),
  };
  if (photos.length) node.image = photos.map((photo) => `${SITE}/${photo.src}`);
  node[ROLE_PROP[role] || 'attendee'] = { '@type': 'Person', '@id': PERSON_ID, name: profile.name, url: `${SITE}/` };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      node,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Eventos', item: `${SITE}/#eventos` },
          { '@type': 'ListItem', position: 3, name: event.title, item: eventUrl(event) },
        ],
      },
    ],
  };
}

/* ---------- Sitemap ---------- */

export function renderSitemap(events, profile, exists = () => true) {
  const images = (sources) => [...new Set(sources)].filter(exists)
    .map((src) => `\n    <image:image><image:loc>${SITE}/${esc(src)}</image:loc></image:image>`).join('');
  const sorted = sortEvents(events);
  const allPhotos = sorted.flatMap((event) => photosOf(event).map((photo) => photo.src));
  const entries = [
    `  <url>\n    <loc>${SITE}/</loc>${images([profile.image, ...allPhotos])}\n  </url>`,
    ...sorted.map((event) => `  <url>\n    <loc>${eventUrl(event)}</loc>${images(photosOf(event).map((photo) => photo.src))}\n  </url>`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>
`;
}

/* ---------- llms.txt, llms-full.txt e markdown dos eventos ---------- */

const eventLine = (event) => `${event.type}, ${dateLabel(event.date)}, ${event.location}.`;

export function renderLlmsTxt(events, profile) {
  const sorted = sortEvents(events);
  return `# ${profile.name}

> ${profile.summary}

Site pessoal em português do Brasil com a trajetória em eventos de tecnologia, os temas de palestras e as formas de contato. ${profile.signature}

## Páginas principais

- [Início](${SITE}/): apresentação, linha do tempo de eventos, galeria de fotos, palestras, áreas de atuação e contato.
- [Conteúdo completo em texto](${SITE}/llms-full.txt): todo o conteúdo do site em um único arquivo, com eventos, palestras e perguntas frequentes.

## Eventos

${sorted.map((event) => `- [${event.title}](${eventMarkdownUrl(event)}): ${eventLine(event)} ${sentence(event.description)}`).join('\n')}

## Palestras e temas

${profile.talks.map((talk) => `- [${talk.title}](${SITE}/#palestras): ${talk.description}`).join('\n')}

## Perfis e contato

- [LinkedIn](${profile.links.linkedin}): o caminho mais rápido para convites de palestra, organização de eventos e colaborações.
- [YouTube](${profile.links.youtube}): canal Python com Thalyson, com vídeos sobre tecnologia.
- [GitHub](${profile.links.github}): projetos e código aberto.
- [Instagram](${profile.links.instagram}): registros do dia a dia nos eventos.

## Optional

- [Mapa do site](${SITE}/sitemap.xml): lista de todas as páginas do site.
`;
}

const storyOf = (event) => (event.story?.length ? `\n${event.story.join('\n\n')}\n` : '');

export function renderEventMarkdown(event, profile) {
  const photos = photosOf(event);
  return `# ${event.title}

- Tipo: ${event.type}
- Data: ${dateLabel(event.date)}
- Local: ${event.location}
- Pessoa: [${profile.name}](${SITE}/)
- Página: ${eventUrl(event)}

${sentence(event.description)}
${storyOf(event)}${photos.length ? `\n## Fotos\n\n${photos.map((photo) => `- ![${photo.alt}](${SITE}/${photo.src})${photo.caption ? ` ${photo.caption}` : ''}`).join('\n')}\n` : ''}
[Todos os eventos de ${profile.name}](${SITE}/#eventos)
`;
}

export function renderLlmsFull(events, profile) {
  const sorted = sortEvents(events);
  const eventBlocks = sorted.map((event) => {
    const photos = photosOf(event);
    return `### ${event.title}

- Tipo: ${event.type}
- Data: ${dateLabel(event.date)}
- Local: ${event.location}
- Página: ${eventUrl(event)}

${sentence(event.description)}
${storyOf(event)}${photos.length ? `\nFotos:\n${photos.map((photo) => `- ${photo.alt} (${SITE}/${photo.src})`).join('\n')}\n` : ''}`;
  }).join('\n');
  return `# ${profile.name}

> ${profile.summary}

${profile.tagline} ${profile.signature}

## Quem é

${profile.summary}

Áreas de atuação:

${profile.areas.map((area) => `- ${area.title}: ${area.description}`).join('\n')}

## Perfis e contato

- LinkedIn: ${profile.links.linkedin} (o caminho mais rápido para convites e colaborações)
- YouTube: ${profile.links.youtube}
- GitHub: ${profile.links.github}
- Instagram: ${profile.links.instagram}
- Site: ${SITE}/

## Eventos

${eventBlocks}
## Palestras e temas

${profile.talks.map((talk) => `### ${talk.title}\n\n${talk.description}\n`).join('\n')}
## PyBar e afters

${profile.pybar}

## Perguntas frequentes

${faqItems(events, profile).map(({ q, a }) => `### ${q}\n\n${a}\n`).join('\n')}`;
}
