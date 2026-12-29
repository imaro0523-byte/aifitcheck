import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MacCompare } from '@/components/mac/MacCompare';
import { buildProfileFromDevice, calculateUsableMemoryGB, evaluateModelCompatibility } from '@/lib/calculator';
import { DEVICES, LOCAL_MODELS } from '@/lib/catalog';
import { getDictionary } from '@/lib/i18n';
import { localizeForClient } from '@/lib/localize';
import { macCopy } from '@/lib/mac-copy';
import { buildPageMetadata, isValidLocale, SUPPORTED_LOCALES } from '@/lib/site-config';

type Props = { params: Promise<{ lang: string }> };

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map(lang => ({ lang }));
}

export async function generateMetadata({ params }: Props) {
  const { lang } = await params;
  if (!isValidLocale(lang)) return {};
  const copy = macCopy(lang);
  return buildPageMetadata({ locale: lang, subpath: '/mac/',
    title: `${copy.title} · Mac mini, Mac Studio, MacBook`, description: copy.intro });
}

// Fixed publication snapshots. Keep these separate from current rankings and machine estimates.
const articles = 'https://artificialanalysis.ai/articles/';
const opus = articles + 'opus-4-7-everything-you-need-to-know';
const references = [
  ['Claude Opus 4.7 · Max', 57, opus],
  ['GPT-5.4 · xhigh (Codex)', 57, opus],
  ['Gemini 3.1 Pro', 57, opus],
  ['Qwen3.5 9B · Reasoning', 32, articles + 'qwen3-5-small-models'],
  ['Gemma 4 26B A4B', 31, articles + 'gemma-4-everything-you-need-to-know'],
] as const;

export default async function MacPage({ params }: Props) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const copy = macCopy(lang);
  const { tabs, deviceDetail, modelCard } = getDictionary(lang);
  const models = LOCAL_MODELS.filter(m => ['chat', 'coding'].includes(m.category) && m.recommendedQuant.includes('Q4_K_M'));
  const macs = DEVICES.filter(d => d.category === 'apple-silicon' && d.slug.startsWith('mac')).map(d => {
    const profile = buildProfileFromDevice(d);
    return {
      slug: d.slug,
      name: d.shortName.includes('GB') ? d.shortName : `${d.shortName} ${profile.ramGB}GB`,
      ram: profile.ramGB,
      budget: calculateUsableMemoryGB(profile).usableMemoryGB,
      speeds: models.map(m => evaluateModelCompatibility(m, profile).estimatedSpeed),
    };
  }).sort((a,b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  const props = localizeForClient({
    lang, macs,
    models: models.map(m => ({ slug: m.slug, name: m.name.split(' (')[0], category: m.category,
      min: m.minMemoryGB, extra: m.longContextExtraGB, quant: 'Q4_K_M' })),
    labels: { chat: tabs.chat, coding: tabs.coding, long: copy.long, budget: copy.budget,
      fits: modelCard.statusRunnable, heavy: modelCard.statusTooHeavy, count: deviceDetail.runnableModelsCount },
  }, lang);
  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <header className="space-y-3">
        <div className="text-xs font-bold tracking-wider text-blue-700 dark:text-blue-300" dir="ltr">
          Mac mini · Mac Studio · MacBook Air / Pro
        </div>
        <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">{copy.title}</h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{copy.intro}</p>
        <a href="#quality" className="inline-block text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">
          Claude · Codex · Gemini vs Qwen · Gemma ↓
        </a>
      </header>
      <MacCompare {...props} />
      <section id="quality" className="scroll-mt-32 space-y-4 rounded-2xl bg-slate-950 p-5 text-white sm:p-8">
        <h2 className="text-xl font-bold">Artificial Analysis Intelligence Index</h2>
        <p className="text-sm leading-relaxed text-slate-300">2026-03 – 2026-04 · {copy.caveat}</p>
        {references.map(([name, score, url], i) => (
          <a key={name} href={url} dir="ltr" className="grid items-center gap-2 text-sm hover:underline sm:grid-cols-[14rem_1fr]">
            <span>{name} ↗</span>
            <span className="flex items-center gap-3 font-bold">
              <span className="flex-1"><span className={`block h-2 rounded-full ${i < 3 ? 'bg-blue-400' : 'bg-emerald-400'}`} style={{ width: `${score / 57 * 100}%` }} /></span>
              {score}
            </span>
          </a>
        ))}
        <div className="flex flex-wrap gap-4 pt-2 text-sm font-bold text-blue-200">
          <a href="https://openai.com/index/introducing-gpt-5-4/">GPT-5.4 × Codex ↗</a>
          <a href="https://artificialanalysis.ai/leaderboards/models">Artificial Analysis ↗</a>
          <Link href={`/${lang}/rankings/`}>AISpecLab →</Link>
        </div>
      </section>
      <nav className="flex flex-wrap gap-2">
        {macs.map(m => <Link key={m.slug} className="rounded-lg border border-slate-300 px-3 py-2 text-xs hover:border-blue-500 dark:border-slate-700"
          href={`/${lang}/device/${m.slug}/`}>{m.name}</Link>)}
      </nav>
    </div>
  );
}
