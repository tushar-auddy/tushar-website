import type { OnlineArticle } from './content';
import { siteUrl } from './site';

export function articleSchema(article: OnlineArticle, url: string, image: string): Record<string, unknown>[] {
 const type = ['Article', 'BlogPosting', 'NewsArticle'].includes(article.schema?.type || '') ? article.schema!.type : 'BlogPosting';
 const keywords = [article.keywords?.focus, ...(article.keywords?.related || [])].filter(Boolean);
 const result: Record<string, unknown>[] = [{
  '@context': 'https://schema.org', '@type': type, '@id': `${url}#article`,
  headline: article.title, description: article.seo?.description || article.excerpt,
  mainEntityOfPage: { '@type': 'WebPage', '@id': url },
  image: [{ '@type': 'ImageObject', url: image, caption: article.imageAlt || article.title }],
  datePublished: article.date,
  dateModified: article.modifiedAt || article.date,
  author: { '@type': 'Person', name: 'Tushar Auddy', url: `${siteUrl}/`, sameAs: ['https://www.linkedin.com/in/tushar-auddy/'] },
  publisher: { '@type': 'Person', name: 'Tushar Auddy', url: `${siteUrl}/` },
  articleSection: article.category,
  keywords: keywords.join(', '),
  inLanguage: 'en-IN',
  isAccessibleForFree: true,
  wordCount: article.body ? article.body.split(/\s+/).filter(Boolean).length : undefined,
 }, {
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [
   { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
   { '@type': 'ListItem', position: 2, name: 'The journal', item: `${siteUrl}/journal/` },
   { '@type': 'ListItem', position: 3, name: article.title, item: url },
  ],
 }];
 const faq = article.faq?.filter(item => item.question?.trim() && item.answer?.trim());
 if (article.schema?.includeFaq && faq?.length) result.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(item => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })) });
 if (article.schema?.customJson) {
  try {
   const custom: unknown = JSON.parse(article.schema.customJson);
   for (const item of Array.isArray(custom) ? custom : [custom]) {
    if (item && typeof item === 'object' && !Array.isArray(item) && (item['@type'] || item['@graph'])) result.push({ ...item, '@context': 'https://schema.org' });
   }
  } catch { /* Invalid legacy data must not break the article. */ }
 }
 return result;
}
