// SEO audit for Tushar's Website (GitHub only). Reads the published articles
// and the publishing queue, and reports meta/schema/permalink/interlinking
// problems. Run: node scripts/seo-audit.mjs [--json]
// Exit code 1 when any error-level issue is found.
import fs from 'node:fs';
import path from 'node:path';

const articles = JSON.parse(fs.readFileSync(path.resolve('lib/published-articles.json'), 'utf8'));
const queueDir = path.resolve('queue');
const queued = fs.existsSync(queueDir)
  ? fs.readdirSync(queueDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && fs.existsSync(path.join(queueDir, e.name, 'article.json')))
      .map((e) => JSON.parse(fs.readFileSync(path.join(queueDir, e.name, 'article.json'), 'utf8')))
  : [];
const publishedSlugs = new Set(articles.map((a) => a.slug));
const issues = [];
const add = (level, slug, message) => issues.push({ level, slug, message });

function checkSeo(slug, seoTitle, seoDescription, keywords, schemaType) {
  if (!seoTitle) add('error', slug, 'missing meta title');
  else if (seoTitle.length > 60) add('warn', slug, `meta title ${seoTitle.length} chars (>60, may truncate in search)`);
  else if (seoTitle.length < 25) add('warn', slug, `meta title only ${seoTitle.length} chars`);
  if (seoTitle && /[a-z]$/i.test(seoTitle) && seoTitle.length === 60) add('warn', slug, 'meta title looks cut mid-word at 60 chars');
  if (!seoDescription) add('error', slug, 'missing meta description');
  else if (seoDescription.length > 165) add('warn', slug, `meta description ${seoDescription.length} chars (>165)`);
  else if (seoDescription.length < 110) add('warn', slug, `meta description only ${seoDescription.length} chars`);
  if (!keywords?.focus) add('warn', slug, 'missing focus keyword');
  if (!keywords?.related?.length) add('warn', slug, 'missing related keywords/tags');
  if (!['Article', 'BlogPosting', 'NewsArticle'].includes(schemaType || '')) add('warn', slug, `schema type "${schemaType}" not Article/BlogPosting/NewsArticle`);
}

for (const a of articles) {
  checkSeo(a.slug, a.seo?.title, a.seo?.description, a.keywords, a.schema?.type);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)) add('error', a.slug, 'permalink slug is not lowercase-hyphen');
  if (a.slug.length > 60) add('warn', a.slug, `permalink slug ${a.slug.length} chars (long; never change a published slug)`);
  if (!a.imageAlt?.trim()) add('warn', a.slug, 'missing cover alt text');
  if (a.image && !a.image.startsWith('/images/')) add('warn', a.slug, `cover not on site domain: ${a.image}`);
  const internal = (a.body || '').match(/tushar-auddy\.github\.io\/tushar-website\/journal\/[a-z0-9-]+\//g) || [];
  if (!internal.length) add('warn', a.slug, 'no in-body internal links to other articles');
  for (const url of internal) {
    const target = url.split('/journal/')[1].replace('/', '');
    if (!publishedSlugs.has(target) && !queued.some((q) => q.slug === target)) add('error', a.slug, `internal link target not published or queued: ${target}`);
  }
  if (a.schema?.includeFaq && !a.faq?.length) add('error', a.slug, 'FAQ schema enabled but no FAQ content');
}
for (const q of queued) {
  if (publishedSlugs.has(q.slug)) continue;
  checkSeo(`queue/${q.slug}`, q.seoTitle, q.seoDescription, q.keywords, q.schemaType);
}
const titles = new Map();
for (const a of articles) {
  const t = (a.seo?.title || '').toLowerCase();
  if (t && titles.has(t)) add('error', a.slug, `duplicate meta title with ${titles.get(t)}`);
  titles.set(t, a.slug);
}
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ articles: articles.length, queued: queued.length, issues }, null, 2));
} else {
  console.log(`Published articles: ${articles.length} | Queue folders: ${queued.length}`);
  for (const i of issues) console.log(`${i.level.toUpperCase()} ${i.slug}: ${i.message}`);
  console.log(issues.length ? `${issues.length} issue(s)` : 'SEO audit clean.');
}
process.exit(issues.some((i) => i.level === 'error') ? 1 : 0);
