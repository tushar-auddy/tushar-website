import { Journal } from '@/components/journal';
import { Contact } from '@/components/chrome';
import { siteUrl } from '@/lib/site';
import type { Metadata } from 'next';
export const metadata: Metadata = {title: 'The journal', description: 'Thoughts on politics, lifestyle, entertainment, sports, tech, and the everyday. Explore the personal journal of Tushar Auddy.', alternates: {canonical: `${siteUrl}/journal/`}, openGraph: {title: 'The journal | Tushar Auddy', description: 'News, culture, and the everyday — stories by Tushar Auddy.', type: 'website', url: `${siteUrl}/journal/`, siteName: 'Tushar Auddy — Words with perspective', locale: 'en_IN'}};
export default function JournalPage(){return <main id="main"><Journal full/><Contact/></main>;}
