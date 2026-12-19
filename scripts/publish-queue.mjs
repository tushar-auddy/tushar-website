// Publishes queued articles into the site itself (GitHub only, no Sanity).
//
// Queue format: one folder per article under queue/, containing
//   article.json  { title, slug, category, excerpt, coverAlt, publishAt,
//                   seoTitle, seoDescription, keywords, schemaType, faq }
//   body.md       Markdown body; "## " lines become headings,
//                 [text](url) becomes a link (use for internal interlinking)
//   cover.webp    Cover image (webp/png/jpg), or cover.webp.b64.txt holding
//                 the same image base64-encoded as text. The text form can
//                 be pushed through the GitHub App, which refuses binary
//                 files, so no website upload or login is needed.
//
// When publishAt (ISO 8601 with timezone) has passed, the article is merged
// into lib/published-articles.json and its cover copied to public/images/.
// The workflow then commits the change and deploys GitHub Pages.
//
// SEO sync: for articles already published, SEO fields present in the queue
// article.json (seoTitle, seoDescription, keywords, schemaType, faq) are
// applied to the published copy, and a missing public cover is copied in.
// This lets the daily SEO agent fix meta/schema/interlinking data through
// GitHub alone; the next trigger run applies it. Slugs never change here:
// the permalink /journal/<slug>/ is permanent once published.
import fs from 'node:fs';
import path from 'node:path';

const queueDir = path.resolve('queue');
const articlesFile = path.resolve('lib/published-articles.json');
const imagesDir = path.resolve('public/images');
const CATEGORIES = ['Politics', 'Lifestyle', 'Entertainment', 'Sports', 'Tech', 'Personal notes'];

if (!fs.existsSync(queueDir)) {
  console.log('No queue folder; nothing to publish.');
  process.exit(0);
}

const articles = JSON.parse(fs.readFileSync(articlesFile, 'utf8'));
let changed = false;

function smartTruncate(text, max) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const atWord = cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:—-]+$/, '');
  return atWord || cut.trim();
}

function inlineChildren(text, key) {
  const children = [];
  const markDefs = [];
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let pos = 0;
  let ci = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > pos) {
      ci += 1;
      children.push({ _key: `text-${key}-${ci}`, _type: 'span', text: text.slice(pos, match.index), marks: [] });
    }
    ci += 1;
    if (match[1]) {
      const linkKey = `link-${key}-${ci}`;
      markDefs.push({ _key: linkKey, _type: 'link', href: match[2] });
      children.push({ _key: `text-${key}-${ci}`, _type: 'span', text: match[1], marks: [linkKey] });
    } else if (match[3]) {
      children.push({ _key: `text-${key}-${ci}`, _type: 'span', text: match[3], marks: ['strong'] });
    } else {
      children.push({ _key: `text-${key}-${ci}`, _type: 'span', text: match[4], marks: ['em'] });
    }
    pos = match.index + match[0].length;
  }
  if (pos < text.length) {
    ci += 1;
    children.push({ _key: `text-${key}-${ci}`, _type: 'span', text: text.slice(pos), marks: [] });
  }
  return { children: children.length ? children : [{ _key: `text-${key}-1`, _type: 'span', text, marks: [] }], markDefs };
}

function portableBody(markdown) {
  const blocks = [];
  let key = 0;
  for (const raw of markdown.split(/\n\s*\n/)) {
    const text = raw.trim();
    if (!text) continue;
    key += 1;
    const heading = text.match(/^(#{2,3})\s+(.*)$/s);
    const content = (heading ? heading[2] : text).replace(/\s+/g, ' ').trim();
    const { children, markDefs } = inlineChildren(content, key);
    blocks.push({
      _key: `paragraph-${key}`,
      _type: 'block',
      style: heading ? (heading[1].length === 2 ? 'h2' : 'h3') : 'normal',
      markDefs,
      children,
    });
  }
  return blocks;
}

function seoFromMeta(meta) {
  const title = meta.seoTitle || smartTruncate(meta.title, 55);
  const description = meta.seoDescription || smartTruncate(meta.excerpt, 155);
  return {
    seo: { title, description, socialTitle: meta.socialTitle || title, socialDescription: meta.socialDescription || description },
    ...(meta.keywords ? { keywords: meta.keywords } : {}),
    schema: { type: meta.schemaType || 'BlogPosting', includeFaq: Boolean(meta.faq?.length) },
    ...(meta.faq?.length
      ? { faq: meta.faq.map((item, i) => ({ _key: item._key || `faq-${i + 1}`, question: item.question, answer: item.answer })) }
      : {}),
  };
}

function copyCover(folder, slug) {
  const coverFile = ['cover.webp', 'cover.png', 'cover.jpg', 'cover.jpeg']
    .map((name) => path.join(folder, name))
    .find((file) => fs.existsSync(file));
  const encodedCover = ['cover.webp.b64.txt', 'cover.png.b64.txt', 'cover.jpg.b64.txt']
    .map((name) => path.join(folder, name))
    .find((file) => fs.existsSync(file));
  if (!coverFile && !encodedCover) return null;
  const coverExt = coverFile
    ? path.extname(coverFile).toLowerCase()
    : `.${path.basename(encodedCover).split('.')[1]}`;
  const coverName = `${slug}${coverExt}`;
  const destination = path.join(imagesDir, coverName);
  fs.mkdirSync(imagesDir, { recursive: true });
  if (!fs.existsSync(destination)) {
    if (coverFile) {
      fs.copyFileSync(coverFile, destination);
    } else {
      const base64 = fs.readFileSync(encodedCover, 'utf8').replace(/\s+/g, '');
      fs.writeFileSync(destination, Buffer.from(base64, 'base64'));
      console.log(`Decoded cover from text: ${slug}`);
    }
    changed = true;
  }
  return `/images/${coverName}`;
}

const folders = fs.readdirSync(queueDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => path.join(queueDir, entry.name))
  .filter((folder) => fs.existsSync(path.join(folder, 'article.json')))
  .sort();

for (const folder of folders) {
  const meta = JSON.parse(fs.readFileSync(path.join(folder, 'article.json'), 'utf8'));
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug || '')) throw new Error(`${folder}: invalid slug "${meta.slug}"`);
  if (!CATEGORIES.includes(meta.category)) throw new Error(`${folder}: invalid category "${meta.category}"`);
  const publishAt = new Date(meta.publishAt);
  if (Number.isNaN(publishAt.getTime())) throw new Error(`${folder}: invalid publishAt`);
  const existing = articles.find((article) => article.slug === meta.slug);
  if (existing) {
    // SEO sync for an already-published article (slug/permalink untouched).
    const coverPath = copyCover(folder, meta.slug);
    const before = JSON.stringify(existing);
    if (coverPath && existing.image !== coverPath) existing.image = coverPath;
    if (meta.seoTitle || meta.seoDescription || meta.keywords || meta.schemaType || meta.faq) {
      const seo = seoFromMeta({
        ...meta,
        seoTitle: meta.seoTitle || existing.seo?.title,
        seoDescription: meta.seoDescription || existing.seo?.description,
        keywords: meta.keywords || existing.keywords,
        schemaType: meta.schemaType || existing.schema?.type,
        faq: meta.faq || existing.faq,
      });
      Object.assign(existing, seo);
    }
    if (JSON.stringify(existing) !== before) {
      existing.modifiedAt = new Date().toISOString();
      changed = true;
      console.log(`SEO sync: ${meta.slug}`);
    } else {
      console.log(`Already published, SEO up to date: ${meta.slug}`);
    }
    continue;
  }
  if (publishAt > new Date()) {
    console.log(`Waiting: ${meta.slug} publishes at ${meta.publishAt}`);
    continue;
  }
  const coverPath = copyCover(folder, meta.slug);
  if (!coverPath) throw new Error(`${folder}: no cover image found`);
  const body = fs.readFileSync(path.join(folder, 'body.md'), 'utf8').trim();
  const words = body.split(/\s+/).length;
  articles.unshift({
    slug: meta.slug,
    title: meta.title,
    excerpt: meta.excerpt,
    category: meta.category,
    image: coverPath,
    imageAlt: meta.coverAlt || '',
    date: publishAt.toISOString(),
    readTime: `${Math.max(1, Math.ceil(words / 200))} min read`,
    body,
    portableBody: portableBody(body),
    status: 'published',
    ...seoFromMeta(meta),
  });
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
