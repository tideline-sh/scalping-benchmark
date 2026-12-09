import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');

function walkHtmlFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkHtmlFiles(full, out);
    } else if (ent.isFile() && ent.name === 'index.html') {
      out.push(full);
    }
  }
  return out;
}

function unescapeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

const htmlFiles = walkHtmlFiles(distDir);
if (htmlFiles.length === 0) {
  console.error('FAIL: No index.html files found in web/dist/');
  process.exit(1);
}

const routePathToFile = new Map();
for (const file of htmlFiles) {
  const rel = path.relative(distDir, path.dirname(file)).replace(/\\/g, '/');
  // Every directory route ends with trailing slash to match GitHub Pages 200 OK direct serve
  const urlPath = rel === '' ? '/' : `/${rel}/`;
  routePathToFile.set(urlPath, file);
}

const incomingLinks = new Map();
for (const p of routePathToFile.keys()) {
  incomingLinks.set(p, new Set());
}

const errors = [];

for (const [urlPath, file] of routePathToFile.entries()) {
  const html = fs.readFileSync(file, 'utf8');

  // Check #1: Title < 60 characters
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  if (!titleMatch) {
    errors.push(`${urlPath}: Missing <title>`);
  } else {
    const decodedTitle = unescapeEntities(titleMatch[1].trim());
    const charLen = [...decodedTitle].length;
    if (charLen >= 60 || charLen < 10) {
      errors.push(`${urlPath}: <title> length ${charLen} out of [10, 59] ("${decodedTitle}")`);
    }
  }

  // Check #2: Single <h1> + direct-answer-lead paragraph in SSR fallback
  const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  if (h1Matches.length !== 1) {
    errors.push(`${urlPath}: Expected exact 1 <h1>, found ${h1Matches.length}`);
  }
  if (!html.includes('class="direct-answer-lead"')) {
    errors.push(`${urlPath}: Missing direct-answer-lead paragraph below <h1>`);
  }

  // Check #3 & #6: Trailing-slash Canonical + 13 Hreflang tags + Valid JSON-LD + FAQPage
  const canonicalMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
  const expectedCanonical = `https://scalpbench.org${urlPath}`;
  if (!canonicalMatch || canonicalMatch[1] !== expectedCanonical) {
    errors.push(
      `${urlPath}: Canonical mismatch (got "${canonicalMatch?.[1]}", expected "${expectedCanonical}")`
    );
  }

  const hreflangMatches = [
    ...html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/gi),
  ];
  if (hreflangMatches.length !== 13) {
    errors.push(
      `${urlPath}: Expected 13 hreflang tags (12 locales + x-default), got ${hreflangMatches.length}`
    );
  } else {
    for (const hm of hreflangMatches) {
      if (!hm[2].endsWith('/')) {
        errors.push(`${urlPath}: hreflang "${hm[1]}" URL missing trailing slash ("${hm[2]}")`);
      }
    }
  }

  const jsonLdMatches = [
    ...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi),
  ];
  if (jsonLdMatches.length === 0) {
    errors.push(`${urlPath}: Missing JSON-LD structured data`);
  } else {
    for (const m of jsonLdMatches) {
      try {
        const parsed = JSON.parse(m[1]);
        const graph = parsed['@graph'] || [];
        const hasFaq = graph.some((node) => node['@type'] === 'FAQPage');
        if (!hasFaq) {
          errors.push(`${urlPath}: JSON-LD @graph missing FAQPage node`);
        }
      } catch (err) {
        errors.push(`${urlPath}: Invalid JSON-LD syntax: ${err.message}`);
      }
    }
  }

  // Check #7: Zero [CHECK] / TODO / Lorem ipsum placeholders
  if (/\[CHECK\]|Lorem ipsum|TODO:/i.test(html)) {
    errors.push(`${urlPath}: Found placeholder text ([CHECK] / TODO / Lorem ipsum)`);
  }

  // Check #5: Internal links resolve WITHOUT 301 trailing-slash redirect & record incoming links
  const anchorMatches = [...html.matchAll(/<a\s+[^>]*href="([^"]+)"/gi)];
  for (const a of anchorMatches) {
    const href = a[1];
    if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('#')) {
      continue;
    }
    const cleanHref = href.split('?')[0].split('#')[0] || '/';
    if (routePathToFile.has(cleanHref)) {
      if (cleanHref !== urlPath) {
        incomingLinks.get(cleanHref).add(urlPath);
      }
    } else {
      const staticAsset = path.join(distDir, cleanHref.replace(/^\//, ''));
      if (!fs.existsSync(staticAsset) || fs.statSync(staticAsset).isDirectory()) {
        errors.push(
          `${urlPath}: Non-canonical or broken internal link -> "${href}" (must end with '/' for directory routes)`
        );
      }
    }
  }
}

for (const [urlPath, sources] of incomingLinks.entries()) {
  if (sources.size < 3) {
    errors.push(`${urlPath}: Only ${sources.size} incoming internal links (minimum 3 required)`);
  }
}

if (errors.length > 0) {
  console.error(`SEO CHECK FAILED (${errors.length} issues):`);
  errors.slice(0, 25).forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log(
  `[seo-check] PASS: All ${routePathToFile.size} localized static routes verified (<60 char titles, zero-301 trailing slashes, single H1 + direct answer, 13 hreflangs, valid JSON-LD + FAQPage, 0 broken links, >=3 incoming links/page).`
);
