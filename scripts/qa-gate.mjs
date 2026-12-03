import { chromium } from 'playwright';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const year = String(new Date().getFullYear());
const failures = [];

const bannedPhrases = [
  'iso 27001 certified',
  'top 5',
  'cyberwarfare',
  'no offshore',
  'free retest',
  '15,000',
  'canada-only',
  'never leaves canada',
  'trilight',
  'kvitrax',
  'rapid7',
];

const offToken = ['#8b1538', '#dc2626', '#6b1028', '#962929', 'text-blue-100'];

const officeCitiesOutsideAlberta = [
  'toronto', 'vancouver', 'ottawa', 'montreal', 'montréal', 'winnipeg', 'halifax',
  'victoria', 'saskatoon', 'regina', 'hamilton', 'mississauga', 'brampton', 'surrey',
  'kelowna', 'windsor', 'nanaimo', 'fredericton', 'charlottetown', 'yellowknife',
  'whitehorse', 'iqaluit', 'tallinn', 'quebec city',
];

const textExt = new Set(['.ts', '.tsx', '.js', '.mjs', '.css', '.html', '.svg', '.txt', '.xml', '.json']);

function fail(scope, message) {
  failures.push(`${scope}: ${message}`);
}

async function walk(dir, acc = []) {
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function priceHits(text) {
  const hits = [];
  const re = /[$€]\s?\d[\d,]*(?:\.\d+)?|\bUSD\b|\bEUR\b/g;
  for (const line of text.split('\n')) {
    const matches = line.match(re) || [];
    for (const match of matches) {
      if (/^[$€]\s?[1-9]$/.test(match) && line.includes('.replace(')) continue;
      hits.push(match);
    }
  }
  return hits;
}

function scanText(file, text) {
  const lower = text.toLowerCase();
  const rel = path.relative(root, file);

  for (const phrase of bannedPhrases) {
    if (lower.includes(phrase)) fail('claims', `${rel} contains "${phrase}"`);
  }

  for (const city of officeCitiesOutsideAlberta) {
    const cityRe = new RegExp(`\\b${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (cityRe.test(text)) fail('office', `${rel} names an office city outside Alberta (${city})`);
  }

  for (const hit of priceHits(text)) {
    fail('price', `${rel} contains a price (${hit})`);
  }

  for (const token of offToken) {
    if (lower.includes(token)) fail('colour', `${rel} uses off-token colour ${token}`);
  }

  const copyrightRe = /©\s*(\d{4})|copyright\s*(?:©\s*)?(\d{4})/gi;
  let match;
  while ((match = copyrightRe.exec(text))) {
    const found = match[1] || match[2];
    if (found !== year) fail('copyright', `${rel} copyright year ${found} is not ${year}`);
  }
}

async function scanFiles() {
  const files = [
    ...(await walk(path.join(root, 'src'))),
    path.join(root, 'index.html'),
    ...(await walk(path.join(root, 'dist'))),
    ...(await walk(path.join(root, 'public'))),
  ];
  for (const file of files) {
    if (file.endsWith('scripts/qa-gate.mjs') || file.includes(`${path.sep}scripts${path.sep}qa-gate.mjs`)) continue;
    const ext = path.extname(file).toLowerCase();
    if (!textExt.has(ext)) continue;
    try {
      const info = await stat(file);
      if (!info.isFile() || info.size > 5_000_000) continue;
      const text = await readFile(file, 'utf8');
      scanText(file, text);
    } catch {
      // skip unreadable binaries that share a text extension
    }
  }
}

function sameOrigin(url, base) {
  try {
    const target = new URL(url, base);
    const origin = new URL(base);
    return target.origin === origin.origin;
  } catch {
    return false;
  }
}

async function checkPreview(base) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const seen = new Set();
  const queue = ['/'];
  const widths = [1280, 390];

  try {
    while (queue.length && seen.size < 40) {
      const next = queue.shift();
      const pageUrl = new URL(next, base);
      const share = new URL(base).searchParams.get('_vercel_share');
      if (share) pageUrl.searchParams.set('_vercel_share', share);
      const href = pageUrl.href;
      if (seen.has(href)) continue;
      seen.add(href);

      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        const response = await page.goto(href, { waitUntil: 'networkidle', timeout: 30000 });
        const status = response ? response.status() : 0;
        if (status !== 200) {
          fail('link', `${href} returned ${status} at ${width}px`);
          continue;
        }

        if (width === 390) {
          const box = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          }));
          if (box.scrollWidth > box.clientWidth + 1) {
            fail('overflow', `${href} overflows at 390px (${box.scrollWidth} > ${box.clientWidth})`);
          }
        }

        if (width !== 1280) continue;

        const found = await page.evaluate(() => {
          const links = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') || '');
          const images = [...document.querySelectorAll('img[src]')].map((img) => img.getAttribute('src') || '');
          const footer = document.querySelector('footer')?.innerText || '';
          return { links, images, footer };
        });

        const years = [...found.footer.matchAll(/©\s*(\d{4})/g)].map((item) => item[1]);
        if (years.length === 0 || years.some((item) => item !== year)) {
          fail('copyright', `${href} footer copyright is not ${year}`);
        }

        for (const link of found.links) {
          if (!link || link.startsWith('#') || link.startsWith('mailto:') || link.startsWith('tel:')) continue;
          if (!sameOrigin(link, href)) continue;
          const absolute = new URL(link, pageUrl);
          absolute.hash = '';
          absolute.searchParams.delete('_vercel_share');
          const pathOnly = `${absolute.pathname}${absolute.search}`;
          if (!seen.has(absolute.href) && !queue.includes(pathOnly)) {
            queue.push(pathOnly);
          }
        }

        const images = [...new Set(found.images.filter(Boolean))];
        for (const src of images) {
          if (!sameOrigin(src, pageUrl)) continue;
          const imageUrl = new URL(src, pageUrl);
          if (share) imageUrl.searchParams.set('_vercel_share', share);
          const imageResponse = await page.request.get(imageUrl.href);
          const type = imageResponse.headers()['content-type'] || '';
          if (imageResponse.status() !== 200 || type.includes('text/html')) {
            fail('image', `${imageUrl.href} on ${href} returned ${imageResponse.status()} ${type || 'without an image type'}`);
          }
        }
      }
    }
  } finally {
    await browser.close();
  }
}

const preview = process.argv[2] || process.env.QA_BASE_URL;

await scanFiles();
if (!preview) {
  fail('preview', 'Pass the preview URL: npm run qa:gate -- http://127.0.0.1:4173');
} else {
  try {
    await checkPreview(preview);
  } catch (error) {
    fail('preview', error instanceof Error ? error.message : String(error));
  }
}

if (failures.length) {
  console.error(`QA gate failed (${failures.length})`);
  for (const item of failures) console.error(`- ${item}`);
  process.exit(1);
}

console.log(`QA gate passed for ${preview} (${year})`);
