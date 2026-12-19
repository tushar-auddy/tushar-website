# Article publishing queue (GitHub only)

Articles placed here publish automatically at their scheduled time — no
Sanity, no browser, no sign-in. The `Publish queued articles` GitHub
Actions workflow checks this folder every 15 minutes, merges due articles
into `lib/published-articles.json`, copies covers to `public/images/`,
commits, and deploys GitHub Pages.

One folder per article, named after its slug:

```
queue/<slug>/
  article.json   { "title", "slug", "category", "excerpt", "coverAlt",
                   "publishAt", "seoTitle", "seoDescription",
                   "keywords": {"focus", "related": [...]},
                   "schemaType", "faq": [{"question", "answer"}] }
  body.md        Markdown body; "## " lines become headings,
                 [text](url) becomes a link
  cover.webp     Cover image, 2400 x 1350
```

- `category` must be one of: Politics, Lifestyle, Entertainment, Sports,
  Tech, Personal notes.
- `publishAt` is ISO 8601 with timezone, e.g. `2026-12-19T09:00:00+05:30`.
- Publishing is idempotent: articles already on the site by slug are
  skipped, so queued folders can stay here safely.
- SEO sync: editing `seoTitle`, `seoDescription`, `keywords`,
  `schemaType`, or `faq` in a published article's queue `article.json`
  updates the live article on the next trigger run. The slug/permalink
  never changes — `/journal/<slug>/` is the permanent canonical URL.
- SEO fields are required for new articles: meta title 30–55 chars,
  meta description 130–160 chars, one focus keyword, 3–6 related
  keywords, schema type (`NewsArticle` for news, `BlogPosting`
  otherwise), and FAQ only when the article itself answers the questions.
- Interlinking: add 2–3 contextual links in `body.md` to relevant
  published articles, e.g.
  `[WhatsApp Zaps](https://tushar-auddy.github.io/tushar-website/journal/whatsapp-zaps-snapchat-12-second-photos-vanish/)`.
- Audit anytime with `node scripts/seo-audit.mjs`.
- Live link once published: `/journal/<slug>/`
  (legacy `/read/?story=<slug>` still works but is noindex).

Cover can also be `cover.webp.b64.txt` (base64 text); the publish script
decodes it, so covers can be pushed without a website upload.
