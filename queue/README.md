# Article publishing queue (GitHub only)

Articles placed here publish automatically at their scheduled time — no
Sanity, no browser, no sign-in. The `Publish queued articles` GitHub
Actions workflow checks this folder every 15 minutes, merges due articles
into `lib/published-articles.json`, copies covers to `public/images/`,
commits, and deploys GitHub Pages.

One folder per article, named after its slug:

```
queue/<slug>/
  article.json   { "title", "slug", "category", "excerpt", "coverAlt", "publishAt" }
  body.md        Markdown body; "## " lines become headings
  cover.webp     Cover image, 2400 x 1350
```

- `category` must be one of: Politics, Lifestyle, Entertainment, Personal notes.
- `publishAt` is ISO 8601 with timezone, e.g. `2026-12-19T09:00:00+05:30`.
- Publishing is idempotent: articles already on the site by slug are
  skipped, so queued folders can stay here safely.
- Live link once published: `/read/?story=<slug>` (also `/journal/<slug>/`).

Cover can also be `cover.webp.b64.txt` (base64 text); the publish script decodes it, so covers can be pushed without a website upload.
