import { LocalReader } from '@/components/reader';
import type { Metadata } from 'next';
import { Suspense } from 'react';
// Legacy reader URL (?story=<slug>). The indexable permalink for every
// GitHub-published article is /journal/<slug>/, so this duplicate view is
// noindex,follow to keep search engines on the canonical article pages.
export const metadata: Metadata={title:'Your story',robots:{index:false,follow:true}};
export default function ReadPage(){return <main id="main"><Suspense fallback={<div className="not-found" role="status"><p>Opening your story…</p></div>}><LocalReader/></Suspense></main>;}
