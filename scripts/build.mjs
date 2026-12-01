import { mkdir, copyFile, cp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { SITE, fillHome, photosOf, renderEventPage, sortEvents } from './render.mjs';

const events = sortEvents(JSON.parse(await readFile('data/events.json', 'utf8')));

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

// Páginas de cada evento: eventos/<slug>/index.html
for (const event of events) {
  const eventDirectory = join('eventos', event.slug);
  await mkdir(eventDirectory, { recursive: true });
  await writeFile(join(eventDirectory, 'index.html'), renderEventPage(event));
}

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });

// Home: eventos, filtros e galeria saem de data/events.json
const homeSource = await readFile('index.html', 'utf8');
await writeFile('dist/index.html', fillHome(homeSource, events, { exists: (src) => existsSync(src) }));

const filesToCopy = ['styles.css', 'robots.txt', 'sitemap.xml'];
if (existsSync('CNAME')) {
  filesToCopy.push('CNAME');
}

for (const file of filesToCopy) {
  await copyFile(file, `dist/${file}`);
}

await cp('eventos', 'dist/eventos', { recursive: true });

const eventUrls = events.map((event) => `  <url><loc>${SITE}/eventos/${event.slug}/</loc></url>`).join('\n');
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}/</loc></url>\n${eventUrls}\n</urlset>\n`);

await cp('assets', 'dist/assets', { recursive: true });
await cp('data', 'dist/data', { recursive: true });

console.log('✅ Site build concluído em dist/');
