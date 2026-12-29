import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DeviceGuide } from '@/components/DeviceGuide';
import { getDeviceBySlug } from '@/lib/catalog';
import { clips, guideCopy } from '@/lib/device-guides';
import { compareCopy } from '@/lib/compare';
import { buildPageMetadata, isValidLocale, SUPPORTED_LOCALES } from '@/lib/site-config';

type Props = { params: Promise<{ lang: string }> };

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map(lang=>({lang}));
}

export async function generateMetadata({params}:Props) {
  const {lang}=await params;
  if(!isValidLocale(lang)) return {};
  return buildPageMetadata({locale:lang,subpath:'/shorts/',
    title:`AI Shorts · ${guideCopy(lang).heading} · Mac, RTX, Android`,
    description:`${compareCopy(lang).title} · RTX 4060, Mac mini M4, OnePlus 15, Xiaomi 18 Pro, RTX 5090, REDMI & POCO. ${compareCopy(lang).note}`});
}

export default async function ShortsPage({params}:Props) {
  const {lang}=await params;
  if(!isValidLocale(lang)) notFound();
  return <div className="mx-auto max-w-4xl space-y-5">
    <header className="space-y-4 rounded-2xl bg-slate-950 p-6 text-white">
      <p className="text-sm font-bold text-emerald-300">AISpecLab · AI Shorts · {lang==='ko'?'KO':'EN'}</p>
      <h1 className="text-3xl font-extrabold">{guideCopy(lang).heading} · {compareCopy(lang).title}</h1>
      <nav className="flex flex-wrap gap-2">
        {clips.map(clip=><Link key={clip.key} className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold hover:bg-blue-600"
          href={`#clip-${clip.key}`}>{getDeviceBySlug(clip.device)!.shortName}</Link>)}
      </nav>
    </header>
    {clips.map(episode=><DeviceGuide key={episode.key} lang={lang} device={getDeviceBySlug(episode.device)!} episode={episode}/>)}
  </div>;
}
