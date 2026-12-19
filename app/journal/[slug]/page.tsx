import { assetPath, siteUrl } from '@/lib/site';
import { articles } from '@/lib/articles';
import { PublishedReader } from '@/components/published-reader';
import { articleSchema } from '@/lib/article-schema';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
export const dynamicParams = false;
export function generateStaticParams(){return articles.map(a=>({slug:a.slug}));}
export async function generateMetadata({params}: {params: Promise<{slug: string}>}): Promise<Metadata>{
 const {slug}=await params;const article=articles.find(a=>a.slug===slug);
 if(!article)return {title:'Story not found',robots:{index:false,follow:true}};
 const image=new URL(assetPath(article.seo?.image||article.image),new URL(siteUrl).origin).href;
 const title=article.seo?.title||article.title;const description=article.seo?.description||article.excerpt;
 const socialTitle=article.seo?.socialTitle||title;const socialDescription=article.seo?.socialDescription||description;
 const canonical=article.seo?.canonicalUrl||`${siteUrl}/journal/${slug}/`;
 const tags=[article.keywords?.focus,...(article.keywords?.related||[])].filter(Boolean) as string[];
 return {title,description,keywords:tags,authors:[{name:'Tushar Auddy',url:`${siteUrl}/`}],creator:'Tushar Auddy',publisher:'Tushar Auddy',category:article.category,alternates:{canonical},robots:article.seo?.noIndex?{index:false,follow:true}:{index:true,follow:true},openGraph:{title:socialTitle,description:socialDescription,type:'article',publishedTime:article.date,modifiedTime:article.modifiedAt||article.date,authors:['Tushar Auddy'],section:article.category,tags,url:canonical,siteName:'Tushar Auddy — Words with perspective',locale:'en_IN',images:[{url:image,alt:article.imageAlt||article.title}]},twitter:{card:'summary_large_image',title:socialTitle,description:socialDescription,images:[image]}};
}
export default async function ArticlePage({params}: {params: Promise<{slug:string}>}){
 const {slug}=await params;const article=articles.find(a=>a.slug===slug);if(!article)notFound();
 const image=new URL(assetPath(article.seo?.image||article.image),new URL(siteUrl).origin).href;
 const schema=JSON.stringify(articleSchema(article,`${siteUrl}/journal/${slug}/`,image)).replace(/</g,'\\u003c');
 return <main id="main"><script id="article-structured-data" type="application/ld+json" dangerouslySetInnerHTML={{__html:schema}}/><PublishedReader key={article.slug} initialArticle={article}/></main>;
}
