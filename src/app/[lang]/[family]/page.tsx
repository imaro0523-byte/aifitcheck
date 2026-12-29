import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HardwareCompare } from '@/components/HardwareCompare';
import { GuideLinks } from '@/components/DeviceGuide';
import { guideCopy } from '@/lib/device-guides';
import { buildProfileFromDevice } from '@/lib/calculator';
import { DEVICES, LOCAL_MODELS } from '@/lib/catalog';
import { getDictionary } from '@/lib/i18n';
import { localizeForClient } from '@/lib/localize';
import { macCopy } from '@/lib/mac-copy';
import { buildPageMetadata, isValidLocale, SUPPORTED_LOCALES } from '@/lib/site-config';
import { availableIn, compareCopy, families, modelsFor, phoneFamily, type Family } from '@/lib/compare';
import type { Locale } from '@/types/schema';

type Props = { params: Promise<{ lang: string; family: string }> };

export function generateStaticParams() {
  return SUPPORTED_LOCALES.flatMap(lang => families.map(family => ({lang, family})));
}

const devicesFor = (family: Family) => DEVICES.filter(d => availableIn(family, d));

function heading(lang: Locale, family: Family) {
  const c = compareCopy(lang);
  const d = getDictionary(lang);
  const description = {
    mac: 'Mac mini · Mac Studio · MacBook Air / Pro / Neo',
    rtx: 'GeForce RTX 30 / 40 / 50 · VRAM − 1 GB',
    laptop: 'Intel · AMD Radeon · GeForce RTX · Lenovo · HUAWEI',
    iphone: 'iOS · PocketPal AI · Private LLM · MLC Chat',
    galaxy: 'Android · PocketPal AI · MLC Chat',
    android: 'Xiaomi · OnePlus · OPPO · vivo · HONOR · realme · POCO · REDMI · Pixel · Galaxy',
  }[family];
  const rule = phoneFamily(family) ? 'RAM × 60%' : family === 'rtx' ? d.modelCard.statusPartialOffload :
    family === 'laptop' ? 'iGPU ≈ RAM × 50% · dGPU = VRAM − 1 GB' : '';
  return {
    title: family === 'mac' ? macCopy(lang).title : `${c.names[family]} · ${c.title}`,
    description,
    intro: family === 'mac' ? macCopy(lang).intro : `${rule} · ${c.note}`,
  };
}

export async function generateMetadata({ params }: Props) {
  const { lang, family: key } = await params;
  const family = families.find(f => f === key);
  if (!isValidLocale(lang) || !family) return {};
  const {title, description, intro} = heading(lang, family);
  return buildPageMetadata({ locale: lang, subpath: `/${family}/`,
    title: `${title} · ${family === 'android' ? 'Xiaomi, OnePlus, OPPO, vivo' : description}`, description: `${description} · ${intro}` });
}

// Compare only published results from the same index release.
const articles = 'https://artificialanalysis.ai/articles/';
const unscored = [
  ['Qwen3.5 2B','qwen3-5-2b'], ['Gemma 4 E4B','gemma-4-e4b'],
  ['Qwen3.5 9B','qwen3-5-9b'], ['Gemma 4 12B','gemma-4-12b'],
] as const;
const v51 = 'artificial-analysis-intelligence-index-v5-1';
const references = [
  ['Claude Opus 5.6 · max', 65, 'claude-opus-5-6-and-sonnet-5-6'],
  ['GPT-6.3 Astra · max (Codex)', 61, v51],
  ['Gemini 4 Neon · xhigh', 59, v51],
  ['DeepSeek V4.1 Flash 1214 · max', 38, v51],
  ['Muse Glimmer 1.5 · xhigh', 31, 'meta-muse-glimmer-1-5'],
  ['Qwen4 35B A3B · xhigh', 24, 'meta-muse-glimmer-1-5'],
] as const;

export default async function ComparePage({ params }: Props) {
  const { lang, family: key } = await params;
  const family = families.find(f => f === key);
  if (!isValidLocale(lang) || !family) notFound();
  const {title,description,intro} = heading(lang, family);
  const copy = compareCopy(lang);
  const { tabs, deviceDetail, modelCard, scanner } = getDictionary(lang);
  const devices = devicesFor(family).map(d => {
    const profile = buildProfileFromDevice(d);
    profile.matchedDevice = null;
    const addMemory = !d.shortName.includes('GB') && d.category !== 'integrated-gpu';
    return { slug:d.slug, name:d.shortName + (addMemory ? ` ${d.vramGB}GB` : ''), profile };
  }).sort((a,b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  const models = modelsFor(family, LOCAL_MODELS).map(m => ({
    slug: m.slug, name: m.name.includes(' · ') ? m.name : m.name.split(' (')[0], category:m.category,
    minMemoryGB:m.minMemoryGB, recommendedMemoryGB:m.recommendedMemoryGB, workloadFactor:m.workloadFactor,
    speedUnit:m.speedUnit, longContextExtraGB:m.longContextExtraGB, recommendedQuant:m.recommendedQuant,
  }));
  const props = localizeForClient({
    lang, family, devices, models,
    labels: { name:copy.names[family], chat:tabs.chat, coding:tabs.coding, mobile:tabs.mobile, image:tabs.image,
      long:macCopy(lang).long, budget:macCopy(lang).budget, ram:scanner.ramLabel,
      fits:modelCard.statusRunnable, heavy:modelCard.statusTooHeavy, partial:modelCard.statusPartialOffload,
      count:deviceDetail.runnableModelsCount },
  }, lang);
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <nav className="flex flex-wrap gap-2" aria-label={copy.title}>
        {families.map(f => <Link key={f} href={`/${lang}/${f}/`} aria-current={family === f ? 'page' : undefined}
          className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold aria-[current=page]:bg-blue-600 aria-[current=page]:text-white dark:bg-slate-800">{copy.names[f]}</Link>)}
      </nav>
      <header className="space-y-3">
        <div className="text-xs font-bold tracking-wider text-blue-700 dark:text-blue-300" dir="ltr">{description}</div>
        <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{intro} {phoneFamily(family) && guideCopy(lang).region}</p>
        <Link className="me-4 inline-block text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300" href="#device-guides">{guideCopy(lang).heading} ↓</Link>
        <a href="#quality" className="inline-block text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">
          Claude · Codex · Gemini vs Muse · Qwen4 ↓
        </a>
      </header>
      <HardwareCompare key={family} {...props} />
      <div id="device-guides" className="scroll-mt-32"><GuideLinks lang={lang} family={family}/></div>
      <section id="quality" className="scroll-mt-32 space-y-4 rounded-2xl bg-slate-950 p-5 text-white sm:p-8">
        <h2 className="text-xl font-bold">Artificial Analysis Intelligence Index v5.1</h2>
        <p className="text-sm leading-relaxed text-slate-300">2026-12 · {copy.caveat}</p>
        {references.map(([name, score, article], i) => (
          <a key={name} href={articles + article} dir="ltr" className="grid items-center gap-2 text-sm hover:underline sm:grid-cols-[16rem_1fr]">
            <span>{name} ↗</span>
            <span className="flex items-center gap-3 font-bold">
              <span className="flex-1"><span className={`block h-2 rounded-full ${i < 3 ? 'bg-blue-400' : 'bg-emerald-400'}`} style={{ width: `${score / references[0][1] * 100}%` }} /></span>
              {score}
            </span>
          </a>
        ))}
        <div className="flex flex-wrap gap-3 border-t border-white/20 pt-3 text-sm text-slate-300" dir="ltr">
          {unscored.slice(0, phoneFamily(family) ? 2 : 4).map(([name, slug]) =>
            <a key={slug} className="hover:underline" href={`https://artificialanalysis.ai/models/${slug}`}>{name} · N/A ↗</a>)}
        </div>
        <div className="flex flex-wrap gap-4 pt-2 text-sm font-bold text-blue-200">
          <a href="https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt">GPT-6.3 × Codex ↗</a>
          <a href="https://artificialanalysis.ai/leaderboards/models">Artificial Analysis ↗</a>
          <Link href={`/${lang}/rankings/`}>AISpecLab →</Link>
        </div>
      </section>
      <nav className="flex flex-wrap gap-2">
        {devices.map(m => <Link key={m.slug} className="rounded-lg border border-slate-300 px-3 py-2 text-xs hover:border-blue-500 dark:border-slate-700"
          href={`/${lang}/device/${m.slug}/`}>{m.name}</Link>)}
      </nav>
    </div>
  );
}
