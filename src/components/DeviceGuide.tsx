import Link from 'next/link';
import type { DeviceSpec, Locale } from '@/types/schema';
import { getDeviceBySlug, getModelBySlug } from '@/lib/catalog';
import { buildProfileFromDevice, calculateUsableMemoryGB, estimateInference } from '@/lib/calculator';
import { compareCopy, familyOf, phoneFamily, type Family } from '@/lib/compare';
import { getDictionary } from '@/lib/i18n';
import { macCopy } from '@/lib/mac-copy';
import { clips, comparisonPath, guideCopy, highlights, type Clip } from '@/lib/device-guides';
import { deviceSources } from '@/lib/device-sources';

const formatName = (device: DeviceSpec) => device.shortName.includes('GB') ? device.shortName :
  `${device.shortName} ${device.isIntegrated ? device.defaultRamGB : device.vramGB}GB`;

export function guideInfo(lang:Locale, device:DeviceSpec) {
  const family = familyOf(device);
  if (!family) return;
  const clip = clips.find(c => c.device === device.slug);
  const profile = buildProfileFromDevice(device);
  const budget = calculateUsableMemoryGB(profile).usableMemoryGB;
  const mobile = phoneFamily(family);
  const ids = clip?.models ?? (mobile
    ? [budget >= 5.7 ? 'gemma-4-e4b' : 'gemma-4-e2b-mobile', 'qwen-3-5-2b']
    : budget >= 55 ? ['mistral-5-nano-preview','llama-3-3-70b']
    : budget >= 19.5 ? ['gemma-4-31b','gemma-4-12b']
    : budget >= 8.2 ? ['gemma-4-12b','qwen-3-5-9b']
    : budget >= 6.2 ? ['qwen-3-5-9b','qwen-3-5-4b-mobile']
    : ['qwen-3-5-2b','qwen-3-5-4b-mobile']);
  const rows = ids.map(id => {
    const m = getModelBySlug(id)!;
    const cases = [m.minMemoryGB, Number((m.minMemoryGB + m.longContextExtraGB).toFixed(2))].map(minMemoryGB =>
      ({ size:minMemoryGB, status:estimateInference({...m,minMemoryGB},profile).status }));
    return { id, name:m.name.split(' (')[0], quant:m.recommendedQuant, cases };
  });
  const copy = guideCopy(lang, formatName(device));
  const question = clip && (lang === 'en' || lang === 'ko') ? clip[lang] : copy.question;
  const body = lang === 'ko' ? clip?.koBody : lang === 'en' ? clip?.enBody : undefined;
  const description = body ?? `${formatName(device)} · ${macCopy(lang).budget} ≈ ${budget} GB. ${copy.short} · ${rows.map(r => r.name+' ≈ '+r.cases[0].size+' GB').join(' / ')}. ${compareCopy(lang).note}`;
  return { family, clip, budget, copy, question, body, description, rows };
}

export function GuideLinks({lang,family}:{lang:Locale;family:Family}) {
  return <nav className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-bold">{guideCopy(lang).heading}</h2>
      <Link className="text-sm font-bold text-blue-600 dark:text-blue-300" href={`/${lang}/shorts/`}>▶ AI Shorts</Link>
    </div>
    <div className="grid gap-2 sm:grid-cols-2">
      {highlights[family].map(slug=>{
        const device=getDeviceBySlug(slug)!;
        return <Link key={slug} className="rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium hover:text-blue-600 dark:bg-slate-900"
          href={`/${lang}/device/${slug}/`}>{guideInfo(lang,device)?.question} ↗</Link>;
      })}
    </div>
  </nav>;
}

export function DeviceGuide({lang,device,episode}:{lang:Locale;device:DeviceSpec;episode?:Clip}) {
  const info=guideInfo(lang,device);
  if(!info) return null;
  const { budget, copy, question, body, rows, clip, family }=info;
  const source=deviceSources[device.slug];
  const { modelCard }=getDictionary(lang);
  const compare=compareCopy(lang);
  const videoLang=lang==='ko'?'ko':'en';
  const video=clip ? `/device-clips/${clip.key}-${videoLang}` : '';
  const target=clip ? comparisonPath(lang,clip) : `/${lang}/${family}/?device=${device.slug}`;
  return <article id={clip && 'clip-'+clip.key} className="scroll-mt-32 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-700 dark:bg-slate-900">
    <div className={episode ? 'grid items-start gap-5 sm:grid-cols-[12rem_1fr]' : ''}>
      {episode && <video className="mx-auto aspect-[9/16] w-48 rounded-2xl bg-slate-950" preload="none" controls playsInline
        poster={video+'.webp'} src={video+'.mp4'} aria-label={question} lang={videoLang}>
        <track default={false} kind="captions" src={video+'.vtt'} srcLang={videoLang} label={videoLang==='ko'?'한국어':'English'} />
      </video>}
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-blue-700 dark:text-blue-300">
          <span>{macCopy(lang).budget} ≈ <bdi>{budget} GB</bdi></span>
          {source && <a href={source} rel="noopener noreferrer" target="_blank" className="underline">{copy.spec} ↗</a>}
          {clip && !episode && <Link href={`/${lang}/shorts/#clip-${clip.key}`}>▶ AI Shorts · {videoLang.toUpperCase()}</Link>}
        </div>
        <h2 className="text-xl font-extrabold tracking-tight">{question}</h2>
        {body && <p className="text-sm leading-relaxed">{body}</p>}
        <table className="w-full table-fixed text-center text-xs tabular-nums [overflow-wrap:anywhere] sm:text-sm">
          <thead className="bg-slate-100 dark:bg-slate-800"><tr>
            <th className="w-[40%] p-2 text-start">LLM</th><th className="py-2">{copy.short}</th><th>{macCopy(lang).long} · 32K+</th>
          </tr></thead>
          <tbody>{rows.map(r=><tr key={r.id} className="border-b border-slate-100 dark:border-slate-800">
            <th scope="row" className="px-2 py-3 text-start"><Link href={`/${lang}/model/${r.id}/`} className="text-blue-700 hover:underline dark:text-blue-300">{r.name} ↗</Link>
              <small className="block font-normal">{r.quant}</small></th>
            {r.cases.map(({size,status},i)=>{
              const heavy=status==='too-heavy', partial=status==='partial-offload';
              return <td key={i} className={heavy?'text-slate-500 dark:text-slate-300':partial?'text-amber-700 dark:text-amber-300':'text-emerald-700 dark:text-emerald-300'}>
                <bdi className="font-bold">{size} GB</bdi>
                <small className="block">{heavy?modelCard.statusTooHeavy:partial?modelCard.statusPartialOffload:modelCard.statusRunnable}</small>
              </td>;
            })}
          </tr>)}</tbody>
        </table>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{compare.note} {phoneFamily(family) && copy.region}</p>
        <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
          <Link href={target} className="rounded-xl bg-blue-600 px-4 py-2.5 text-white hover:bg-blue-700">
            {compare.title} {clip && <bdi> · {formatName(getDeviceBySlug(clip.other)!)}</bdi>} ↗
          </Link>
          {episode && <Link href={`/${lang}/device/${device.slug}/`} className="text-blue-700 dark:text-blue-300">{device.shortName} ↗</Link>}
        </div>
      </div>
    </div>
  </article>;
}
