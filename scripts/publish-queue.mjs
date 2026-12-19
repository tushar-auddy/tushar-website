// Publishes queued articles into the site itself (GitHub only, no Sanity).
//
// Queue format: one folder per article under queue/, containing
//   article.json  { title, slug, category, excerpt, coverAlt, publishAt }
//   body.md       Markdown body; "## " lines become headings
//   cover.webp    Cover image (webp/png/jpg), or cover.webp.b64.txt holding
//                 the same image base64-encoded as text. The text form can
//                 be pushed through the GitHub App, which refuses binary
//                 files, so no website upload or login is needed.
//
// When publishAt (ISO 8601 with timezone) has passed, the article is merged
// into lib/published-articles.json and its cover copied to public/images/.
// The workflow then commits the change and deploys GitHub Pages. Articles
// already present by slug are skipped, so re-runs are safe.
import fs from 'node:fs';
import path from 'node:path';

const queueDir = path.resolve('queue');
const articlesFile = path.resolve('lib/published-articles.json');
const imagesDir = path.resolve('public/images');

if (!fs.existsSync(queueDir)) {
  console.log('No queue folder; nothing to publish.');
  process.exit(0);
}

const articles = JSON.parse(fs.readFileSync(articlesFile, 'utf8'));
const knownSlugs = new Set(articles.map(article => article.slug));
let changed = false;

function portableBody(markdown) {
  const blocks = [];
  let key = 0;
  for (const raw of markdown.split(/\n\s*\n/)) {
    const text = raw.trim();
    if (!text) continue;
    const heading = text.match(/^(#{2,3})\s+(.*)$/s);
    key += 1;
    blocks.push({
      _key: `paragraph-${key}`,
      _type: 'block',
      style: heading ? (heading[1].length === 2 ? 'h2' : 'h3') : 'normal',
      markDefs: [],
      children: [{
        _key: `text-${key}`,
        _type: 'span',
        text: (heading ? heading[2] : text).replace(/\s+/g, ' ').trim(),
        marks: [],
      }],
    });
  }
  return blocks;
}

const folders = fs.readdirSync(queueDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => path.join(queueDir, entry.name))
  .filter(folder => fs.existsSync(path.join(folder, 'article.json')))
  .sort();

for (const folder of folders) {
  const meta = JSON.parse(fs.readFileSync(path.join(folder, 'article.json'), 'utf8'));
  const publishAt = new Date(meta.publishAt);
  if (Number.isNaN(publishAt.getTime())) throw new Error(`${folder}: invalid publishAt`);
  if (knownSlugs.has(meta.slug)) {
    console.log(`Already published, skipping: ${meta.slug}`);
    continue;
  }
  if (publishAt > new Date()) {
    console.log(`Waiting: ${meta.slug} publishes at ${meta.publishAt}`);
    continue;
  }
  const coverFile = ['cover.webp', 'cover.png', 'cover.jpg', 'cover.jpeg']
    .map(name => path.join(folder, name))
    .find(file => fs.existsSync(file));
  const encodedCover = ['cover.webp.b64.txt', 'cover.png.b64.txt', 'cover.jpg.b64.txt']
    .map(name => path.join(folder, name))
    .find(file => fs.existsSync(file));
  if (!coverFile && !encodedCover) throw new Error(`${folder}: no cover image found`);
  const coverExt = coverFile
    ? path.extname(coverFile).toLowerCase()
    : `.${path.basename(encodedCover).split('.')[1]}`;
  const coverName = `${meta.slug}${coverExt}`;
  fs.mkdirSync(imagesDir, { recursive: true });
  if (coverFile) {
    fs.copyFileSync(coverFile, path.join(imagesDir, coverName));
  } else {
    const base64 = fs.readFileSync(encodedCover, 'utf8').replace(/\s+/g, '');
    fs.writeFileSync(path.join(imagesDir, coverName), Buffer.from(base64, 'base64'));
    console.log(`Decoded cover from text: ${meta.slug}`);
  }
  const body = fs.readFileSync(path.join(folder, 'body.md'), 'utf8').trim();
  const words = body.split(/\s+/).length;
  articles.unshift({
    slug: meta.slug,
    title: meta.title,
    excerpt: meta.excerpt,
    category: meta.category,
    image: `/images/${coverName}`,
    imageAlt: meta.coverAlt || '',
    date: publishAt.toISOString(),
    readTime: `${Math.max(1, Math.ceil(words / 200))} min read`,
    body,
    portableBody: portableBody(body),
    status: 'published',
    ...(meta.keywords ? { keywords: meta.keywords } : {}),
    schema: { type: meta.schemaType || 'BlogPosting' },
    seo: { title: meta.title.slice(0, 60), description: meta.excerpt.slice(0, 160) },
  });
  knownSlugs.add(meta.slug);
  changed = true;
  console.log(`Published: ${meta.slug}`);
}

if (changed) {
  articles.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  fs.writeFileSync(articlesFile, `${JSON.stringify(articles, null, 2)}\n`);
  console.log('Updated lib/published-articles.json');
} else {
  console.log('Nothing due; no changes.');
}
