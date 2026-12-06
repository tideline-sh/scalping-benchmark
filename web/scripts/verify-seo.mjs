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
  const urlPath = rel === '' ? '/' : `/${rel}`;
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

  // Check #2: Single <h1> + direct-answer-lead paragraph
  const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  if (h1Matches.length !== 1) {
    errors.push(`${urlPath}: Expected exact 1 <h1>, found ${h1Matches.length}`);
  }
  if (!html.includes('class="direct-answer-lead"')) {
    errors.push(`${urlPath}: Missing direct-answer-lead paragraph below <h1>`);
  }

  // Check #3 & #6: Valid JSON-LD + FAQPage + Canonical + 13 Hreflang tags
  const canonicalMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
  const expectedCanonical =
    urlPath === '/' ? 'https://scalpbench.org/' : `https://scalpbench.org${urlPath}`;
  if (!canonicalMatch || canonicalMatch[1] !== expectedCanonical) {
    errors.push(
      `${urlPath}: Canonical mismatch (got "${canonicalMatch?.[1]}", expected "${expectedCanonical}")`
    );
  }

  const hreflangMatches = [...html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"/gi)];
  if (hreflangMatches.length !== 13) {
    errors.push(`${urlPath}: Expected 13 hreflang tags (12 locales + x-default), got ${hreflangMatches.length}`);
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

  // Check #5: Internal links resolve & record incoming links
  const anchorMatches = [...html.matchAll(/<a\s+[^>]*href="([^"]+)"/gi)];
  for (const a of anchorMatches) {
    const href = a[1];
    if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('#')) {
      continue;
    }
    const cleanHref = href.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
    if (routePathToFile.has(cleanHref)) {
      if (cleanHref !== urlPath) {
        incomingLinks.get(cleanHref).add(urlPath);
      }
    } else {
      const staticAsset = path.join(distDir, cleanHref.replace(/^\//, ''));
      if (!fs.existsSync(staticAsset)) {
        errors.push(`${urlPath}: Broken internal link -> "${href}"`);
      }
    }
  }
}

// Verify >= 3 incoming internal links per indexable page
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
  `[seo-check] PASS: All ${routePathToFile.size} localized static routes verified (<60 char titles, single H1 + direct answer, 13 hreflangs, valid JSON-LD + FAQPage, 0 broken links, >=3 incoming links/page).`
);
