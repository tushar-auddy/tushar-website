import { siteUrl } from '@/lib/site';
import type { MetadataRoute } from 'next';
import { articles } from '@/lib/articles';
export const dynamic='force-static';
export default function sitemap():MetadataRoute.Sitemap{
 const base=siteUrl;
 const latest=articles[0]?.modifiedAt||articles[0]?.date;
 return [
  {url:`${base}/`,lastModified:latest,changeFrequency:'daily',priority:1},
  {url:`${base}/journal/`,lastModified:latest,changeFrequency:'daily',priority:0.8},
  ...articles.map((a,i)=>({url:`${base}/journal/${a.slug}/`,lastModified:a.modifiedAt||a.date,changeFrequency:'weekly' as const,priority:i<5?0.8:0.6})),
 ];
}
