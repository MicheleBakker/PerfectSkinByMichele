import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Lovable needs its own client/server output for previews. External npm builds
// ship only static files, without any Worker or runtime server.
if (process.env.LOVABLE_SANDBOX === '1' || process.env.SANDBOX_ID) {
  console.log('Lovable preview output preserved. External builds export static files to dist.');
} else {
  const source = resolve('.output/client');
  const html = await readFile(resolve(source, 'index.html'), 'utf8');
  if (!html.includes('Perfect Skin')) throw new Error('The salon homepage was not prerendered.');
  const entries = await readdir(source);
  if (entries.some(name => /worker|wrangler/i.test(name))) throw new Error('Unexpected runtime files in static output.');
  await rm(resolve('dist'), { recursive: true, force: true });
  await mkdir(resolve('dist'), { recursive: true });
  await cp(source, resolve('dist'), { recursive: true });
  await rm(resolve('dist/.lovable'), { recursive: true, force: true });
  const canonicalTag = html.match(/<link\b[^>]*\brel="canonical"[^>]*>/i)?.[0];
  const homepage = canonicalTag?.match(/\bhref="([^"]+)"/i)?.[1];
  if (process.env.VITE_SITE_URL?.trim() && !homepage) {
    throw new Error('VITE_SITE_URL is set, but the prerendered homepage has no canonical link.');
  }
  if (homepage) {
    const robotsPath = resolve('dist/robots.txt');
    const robots = await readFile(robotsPath, 'utf8');
    await writeFile(robotsPath, robots.trimEnd() + '\n\nSitemap: ' + new URL('sitemap.xml', homepage).href + '\n');
    await writeFile(resolve('dist/sitemap.xml'), [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url><loc>' + homepage + '</loc></url>',
      '</urlset>',
      '',
    ].join('\n'));
  }
  console.log('Static website exported to dist. No database or runtime server required.');
}