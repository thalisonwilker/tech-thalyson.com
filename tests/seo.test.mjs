import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createSiteServer } from '../scripts/server.mjs';

const SITE = 'https://tech.thalyson.com';
const events = JSON.parse(await readFile('data/events.json', 'utf8'));
const profile = JSON.parse(await readFile('data/profile.json', 'utf8'));
const read = (file) => readFile(join('dist', file), 'utf8');
const server = createSiteServer({ root: 'dist', allowedHost: 'tech.thalyson.com' });

before(async () => { await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve)); });
after(async () => { await new Promise((resolve) => server.close(resolve)); });

function get(path) {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port: server.address().port, path, headers: { host: 'tech.thalyson.com' } }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

function jsonLd(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
}

const graphOf = (html) => jsonLd(html).flatMap((block) => block['@graph'] || [block]);
const metaContent = (html, attr, name) => html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];

test('home has the basics: one h1, canonical, short description and social card that exists', async () => {
  const html = await read('index.html');
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  assert.match(html, /<html lang="pt-BR">/);
  assert.ok(html.includes(`<link rel="canonical" href="${SITE}/">`));
  assert.ok(metaContent(html, 'name', 'description').length <= 160);
  assert.match(metaContent(html, 'name', 'robots'), /max-image-preview:large/);
  const image = metaContent(html, 'property', 'og:image');
  assert.equal(image, `${SITE}/assets/og-card.png`);
  assert.ok(existsSync(image.replace(`${SITE}/`, '')), 'card de compartilhamento existe');
  assert.equal(metaContent(html, 'property', 'og:image:width'), '1200');
  assert.equal(metaContent(html, 'property', 'og:image:height'), '630');
  assert.equal(metaContent(html, 'name', 'twitter:image'), image);
});

test('home JSON-LD describes the person, the site, the events and the FAQ', async () => {
  const html = await read('index.html');
  const graph = graphOf(html);
  const types = graph.map((node) => node['@type']);
  for (const type of ['WebSite', 'ProfilePage', 'Person', 'ItemList', 'FAQPage']) assert.ok(types.includes(type), type);

  const person = graph.find((node) => node['@type'] === 'Person');
  assert.equal(person.name, 'Thalyson Wilker');
  assert.deepEqual(person.sameAs.sort(), [profile.links.github, profile.links.linkedin, profile.links.instagram, profile.youtubeChannel].sort());

  const list = graph.find((node) => node['@type'] === 'ItemList');
  assert.equal(list.numberOfItems, events.length);
  assert.deepEqual(list.itemListElement.map((item) => item.url).sort(), events.map((event) => `${SITE}/eventos/${event.slug}/`).sort());

  const faq = graph.find((node) => node['@type'] === 'FAQPage');
  const visible = html.match(/<section class="section" id="faq"[\s\S]*?<\/section>/)[0];
  assert.equal((visible.match(/<article class="talk">/g) || []).length, faq.mainEntity.length);
  for (const { name } of faq.mainEntity) assert.ok(visible.includes(name), `pergunta visível: ${name}`);
});

test('event pages have valid Event JSON-LD with the right role, breadcrumb and canonical', async () => {
  const roles = { 'flisol-belem-2026': 'performer', 'python-norte-2025': 'organizer', 'python-brasil-2024': 'attendee' };
  const validStatus = ['EventScheduled', 'EventCancelled', 'EventMovedOnline', 'EventPostponed', 'EventRescheduled'].map((status) => `https://schema.org/${status}`);
  for (const event of events) {
    const html = await read(`eventos/${event.slug}/index.html`);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}/eventos/${event.slug}/">`), event.slug);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, event.slug);
    assert.ok(metaContent(html, 'name', 'description').length <= 160, event.slug);
    const graph = graphOf(html);
    const node = graph.find((item) => item['@type'] === 'Event');
    assert.ok(validStatus.includes(node.eventStatus), `${event.slug}: eventStatus válido`);
    assert.equal(node.startDate, event.date);
    if (roles[event.slug]) assert.equal(node[roles[event.slug]]['@id'], `${SITE}/#person`, event.slug);
    const crumbs = graph.find((item) => item['@type'] === 'BreadcrumbList');
    assert.equal(crumbs.itemListElement.length, 3);
    assert.equal(crumbs.itemListElement.at(-1).item, `${SITE}/eventos/${event.slug}/`);
  }
});

test('event cards use h4 under the year heading', async () => {
  const html = await read('index.html');
  const timeline = html.match(/<div class="timeline">[\s\S]*?<div class="invite">/)[0];
  assert.equal((timeline.match(/<h4>/g) || []).length, events.length);
  assert.ok(!timeline.includes('itemscope'), 'sem microdata duplicado com o JSON-LD');
});

test('sitemap lists home and every event, with images that exist', async () => {
  const xml = await read('sitemap.xml');
  for (const url of [`${SITE}/`, ...events.map((event) => `${SITE}/eventos/${event.slug}/`)]) {
    assert.ok(xml.includes(`<loc>${url}</loc>`), url);
  }
  const images = [...xml.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((match) => match[1]);
  assert.ok(images.length > 0);
  for (const image of images) assert.ok(existsSync(image.replace(`${SITE}/`, '')), image);
});

test('robots.txt opens the site to search and AI crawlers and points to the sitemap', async () => {
  const body = (await get('/robots.txt')).body;
  for (const bot of ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'PerplexityBot', 'GPTBot', 'ClaudeBot', 'Google-Extended']) {
    assert.ok(body.includes(`User-agent: ${bot}`), bot);
  }
  assert.ok(!/^Disallow:\s*\//m.test(body), 'não bloqueia nada');
  assert.ok(body.includes(`Sitemap: ${SITE}/sitemap.xml`));
});

test('llms.txt follows the llmstxt.org format and links every event in markdown', async () => {
  const { status, headers, body } = await get('/llms.txt');
  assert.equal(status, 200);
  assert.match(headers['content-type'], /^text\/plain/);
  assert.match(body, /^# Thalyson Wilker\n\n> .+/);
  assert.match(body, /\n## Eventos\n/);
  assert.match(body, /\n## Optional\n/);
  for (const event of events) {
    const url = `${SITE}/eventos/${event.slug}/index.md`;
    assert.ok(body.includes(`[${event.title}](${url})`), event.slug);
    const markdown = await get(`/eventos/${event.slug}/index.md`);
    assert.equal(markdown.status, 200);
    assert.match(markdown.headers['content-type'], /^text\/markdown/);
    assert.ok(markdown.body.startsWith(`# ${event.title}`));
  }
});

test('llms-full.txt carries events, talks and the FAQ', async () => {
  const { status, body } = await get('/llms-full.txt');
  assert.equal(status, 200);
  for (const event of events) assert.ok(body.includes(`### ${event.title}`), event.title);
  for (const talk of profile.talks) assert.ok(body.includes(`### ${talk.title}`), talk.title);
  assert.match(body, /\n## Perguntas frequentes\n/);
});

test('talks in data/profile.json match the text shown on the home page', async () => {
  const html = await read('index.html');
  const section = html.match(/<section class="section" id="palestras"[\s\S]*?<\/section>/)[0];
  for (const talk of profile.talks) {
    assert.ok(section.includes(`<h3>${talk.title}</h3>`), `título: ${talk.title}`);
    assert.ok(section.includes(`<p>${talk.description}</p>`), `descrição: ${talk.title}`);
  }
});

test('404.html is not indexable and keeps the site navigation', async () => {
  const html = await read('404.html');
  assert.match(html, /<meta name="robots" content="noindex, follow">/);
  assert.ok(!html.includes('rel="canonical"'));
  assert.ok(html.includes('href="/#eventos"'));
});

test('internal links and images on every page point to files that exist', async () => {
  const pages = ['index.html', '404.html', ...events.map((event) => `eventos/${event.slug}/index.html`)];
  const missing = [];
  for (const page of pages) {
    const html = await read(page);
    for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"#?]*)(?:[#?][^"]*)?"/g)) {
      if (url.startsWith('/assets/pybar/')) continue; // fotos do PyBar são opcionais
      const target = join('dist', url);
      const ok = existsSync(target) && (!statSync(target).isDirectory() || existsSync(join(target, 'index.html')));
      if (!ok) missing.push(`${page} -> ${url}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('every file under dist/eventos is reachable through the server', async () => {
  const files = readdirSync('dist/eventos', { recursive: true }).filter((file) => /index\.(html|md)$/.test(file));
  assert.equal(files.length, events.length * 2);
  for (const file of files) {
    const path = `/eventos/${file.replace(/index\.html$/, '')}`;
    assert.equal((await get(path)).status, 200, path);
  }
});
