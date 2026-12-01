import { mkdir, copyFile, cp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { OG_IMAGE } from './common.mjs';
import { fillHome, photosOf, renderEventPage, renderNotFound, sortEvents } from './render.mjs';
import { renderEventMarkdown, renderLlmsFull, renderLlmsTxt, renderSitemap } from './seo.mjs';

const events = sortEvents(JSON.parse(await readFile('data/events.json', 'utf8')));
const profile = JSON.parse(await readFile('data/profile.json', 'utf8'));

for (const event of events) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event.slug || '')) {
    throw new Error(`Slug inválido para o evento: ${event.title}`);
  }
  for (const photo of photosOf(event)) {
    if (!existsSync(photo.src)) {
      console.warn(`⚠️  Foto não encontrada e ignorada: ${photo.src} (${event.title})`);
    }
  }
}
if (!existsSync(OG_IMAGE.path)) {
  console.warn(`⚠️  Card de compartilhamento ausente: ${OG_IMAGE.path}`);
}

// Páginas de cada evento: HTML para pessoas e markdown para IAs (eventos/<slug>/)
for (const event of events) {
  const eventDirectory = join('eventos', event.slug);
  await mkdir(eventDirectory, { recursive: true });
  await writeFile(join(eventDirectory, 'index.html'), renderEventPage(event, events, profile));
  await writeFile(join(eventDirectory, 'index.md'), renderEventMarkdown(event, profile));
}

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });

// Home: eventos, filtros, galeria, JSON-LD e perguntas rápidas saem dos arquivos em data/
const homeSource = await readFile('index.html', 'utf8');
await writeFile('dist/index.html', fillHome(homeSource, events, { exists: (src) => existsSync(src), profile }));

const filesToCopy = ['styles.css', 'robots.txt'];
if (existsSync('CNAME')) {
  filesToCopy.push('CNAME');
}

for (const file of filesToCopy) {
  await copyFile(file, `dist/${file}`);
}

await cp('eventos', 'dist/eventos', { recursive: true });

// Camada para buscadores e IAs
await writeFile('dist/sitemap.xml', renderSitemap(events, profile, (src) => existsSync(src)));
await writeFile('dist/llms.txt', renderLlmsTxt(events, profile));
await writeFile('dist/llms-full.txt', renderLlmsFull(events, profile));
await writeFile('dist/404.html', renderNotFound(profile));

await cp('assets', 'dist/assets', { recursive: true });
await cp('data', 'dist/data', { recursive: true });

console.log('✅ Site build concluído em dist/');
