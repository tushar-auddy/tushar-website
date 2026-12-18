'use client';
import { fetchPublishedArticles, type OnlineArticle } from '@/lib/content';
import { assetPath } from '@/lib/site';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowUpRight, ArrowRight, Search, X } from 'lucide-react';
import { articles, categories, formatDate, getLocalArticles, type Article } from '@/lib/articles';

export function ArticleCard({article, index = 0}: {article: Article; index?: number}) {
 return <article className="article-card" style={{animationDelay: `${Math.min(index, 5) * 45}ms`}}><Link href={articles.some(a=>a.slug===article.slug) ? `/journal/${article.slug}/` : `/read/?story=${encodeURIComponent(article.slug)}`} className="card-image-link" aria-label={`Read ${article.title}`}><img src={assetPath(article.image || '/images/writing.jpg')} alt={article.imageAlt || `Illustration for ${article.title}`} loading="lazy"/><span className="card-open"><ArrowUpRight size={20}/></span>{article.sample && <span className="sample-chip">SAMPLE STORY</span>}</Link><div className="card-meta"><span className={`category category-${article.category.toLowerCase().replace(' ', '-')}`}>{article.category}</span><span>{article.readTime}</span></div><Link className="card-title" href={articles.some(a=>a.slug===article.slug) ? `/journal/${article.slug}/` : `/read/?story=${encodeURIComponent(article.slug)}`}><h3>{article.title}</h3></Link><p className="card-excerpt">{article.excerpt}</p><div className="card-bottom"><span>{formatDate(article.date)}</span><span className="story-number">{String(index + 1).padStart(2, '0')} / JOURNAL</span><ArrowUpRight size={18}/></div></article>;
}
export function Journal({full = false}: {full?: boolean}) {
 const [remote,setRemote]=useState<Article[] | null>(null); const [remoteError,setRemoteError]=useState(false);
 useEffect(()=>{const controller=new AbortController();fetchPublishedArticles(controller.signal).then(setRemote).catch(error=>{if(error.name!=='AbortError')setRemoteError(true);});return()=>controller.abort();},[]);
 const [category, setCategory] = useState('All stories'); const [query,setQuery] = useState(''); const [searchOpen,setSearchOpen]=useState(false); const [local,setLocal]=useState<Article[]>([]);
 useEffect(() => {setLocal(getLocalArticles().filter(p=>p.status === 'published'));},[]);
 const Heading = full ? 'h1' : 'h2';
 const published = [...(remote ?? []), ...articles.filter(a=>!(remote ?? []).some(r=>r.slug===a.slug))].sort((a,b)=>b.date.localeCompare(a.date) || a.title.localeCompare(b.title)); const all = [...published, ...local.filter(a=>!a.sample&&!published.some(r=>r.slug===a.slug))]; const filtered = all.filter(a=>(category === 'All stories' || a.category === category) && `${a.title} ${a.excerpt} ${a.category}`.toLowerCase().includes(query.toLowerCase())); const shown = full || category !== 'All stories' || query ? filtered : filtered.slice(0,3);
 return <section className={`journal-section ${full?'journal-full':''}`} id="journal"><Suspense fallback={null}><JournalQuerySync onCategory={setCategory}/></Suspense><div className="container"><div className="section-heading"><div><div className="eyebrow"><span/> THE JOURNAL</div><Heading className="journal-title">{full ? <>A place for <em>perspective.</em></> : <>The world, in <em>words.</em></>}</Heading></div><p>News, culture, and the everyday.{' '}<br/>A few things worth a closer look.</p></div><div className="filter-bar"><div className="filters" role="group" aria-label="Filter stories by category">{['All stories', ...categories].map(c=><button key={c} className={category===c?'selected':''} onClick={()=>setCategory(c)}>{c}{c==='All stories'&&<span>{all.length.toString().padStart(2,'0')}</span>}</button>)}</div><button className="search-toggle icon-button" aria-label={searchOpen?'Close story search':'Search stories'} aria-expanded={searchOpen} onClick={()=>{setSearchOpen(!searchOpen);setQuery('');}}>{searchOpen?<X size={19}/>:<Search size={19}/>}</button></div>{searchOpen&&<div className="search-box"><Search size={18}/><input autoFocus placeholder="Find a story, a topic, a little inspiration…" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search stories"/><span>{filtered.length} found</span></div>}{remoteError&&<p role="status" className="sample-disclosure">New stories are temporarily unavailable. <button className="text-link" onClick={()=>{setRemoteError(false);fetchPublishedArticles().then(setRemote).catch(()=>setRemoteError(true));}}>Try again</button></p>}<div className={`article-grid ${!full && category === 'All stories' && !query && shown.length === 3 ? 'featured-layout' : ''}`}>{shown.map((a,i)=><ArticleCard key={a.slug} article={a} index={i}/>)}</div>{!shown.length&&<div className="empty-state"><h3>No stories here just yet.</h3><p>Try another search or explore a different category.</p><button className="text-link" onClick={()=>{setCategory('All stories');setQuery('');}}>Explore all stories <ArrowRight size={16}/></button></div>}<div className="journal-bottom"><p><span className="tiny-star">✳</span> A little curiosity goes a long way.</p>{!full&&<Link href="/journal/" className="outline-button">Explore the journal <ArrowUpRight size={17}/></Link>}</div></div></section>;
}





function JournalQuerySync({onCategory}: {onCategory:(category:string)=>void}) {
 const query = useSearchParams().get('category');
 useEffect(()=>{onCategory(query && categories.includes(query as typeof categories[number]) ? query : 'All stories');},[query,onCategory]);
 return null;
}
