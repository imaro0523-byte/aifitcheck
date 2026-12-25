import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Cpu,
  HelpCircle,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { Locale } from '@/types/schema';
import {
  buildCanonicalUrl,
  buildPageMetadata,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { localizeForClient } from '@/lib/localize';
import { RANKINGS } from '@/lib/catalog';
import { getRankingsUiCopy } from '@/lib/rankings-i18n';
import { RankingsExplorer } from '@/components/rankings/RankingsExplorer';
import { SocialShareBar } from '@/components/SocialShareBar';
import { AdSlot } from '@/components/AdSlot';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((lang) => ({ lang }));
}

function formatMonthLabel(isoDate: string, locale: Locale): string {
  const [yr, mo] = isoDate.split('-').map(Number);
  const year = yr || 2026;
  const month = mo || 12;
  const enMonths = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const mName = enMonths[month - 1] ?? 'December';
  if (locale === 'ko') return `${year}년 ${month}월`;
  if (locale === 'ja' || locale === 'zh-cn' || locale === 'zh-tw') return `${year}年${month}月`;
  return `${mName} ${year}`;
}

function getDynamicLeaders() {
  const chatEntries = RANKINGS.entries.filter((e) => e.category === 'chat');
  const combinedTop = chatEntries
    .filter((e) => typeof e.combinedRank === 'number')
    .sort((a, b) => (a.combinedRank ?? 99) - (b.combinedRank ?? 99));
  const cloudTop = chatEntries
    .filter((e) => e.track === 'cloud')
    .sort((a, b) => a.rank - b.rank);
  const localTop = chatEntries
    .filter((e) => e.track === 'local')
    .sort((a, b) => a.rank - b.rank);

  const top1 = combinedTop[0]?.name ?? 'Anthropic Claude Opus 5.6';
  const top2 = combinedTop[1]?.name ?? 'OpenAI GPT-6.3 Astra';
  const top3 = combinedTop[2]?.name ?? 'Google Gemini 4';
  const openAiModel =
    cloudTop.find((e) => e.provider.toLowerCase().includes('openai'))?.name ??
    'OpenAI GPT-6.3 Astra';
  const bestLocal = localTop[0]?.name ?? 'Moonshot Kimi K3.1 Pro';
  const secondLocal = localTop[1]?.name ?? 'DeepSeek V4.1 Flash';
  // By id, not by position: models ranked above it may need a server.
  const singleGpuLocal = localTop.find((e) => e.id === 'local-chat-qwen4')?.name ?? 'Alibaba Qwen4-35B-A3B / Qwen3.8-27B';
  return { top1, top2, top3, openAiModel, bestLocal, secondLocal, singleGpuLocal, combinedTop };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isValidLocale(lang)) return {};
  const copy = getRankingsUiCopy(lang);
  const monthLabel = formatMonthLabel(RANKINGS.lastSynced, lang);
  const { top1, top2, top3 } = getDynamicLeaders();

  const dynamicTitle =
    lang === 'en'
      ? `AI Model Ranking & Leaderboard (${monthLabel}) — Local + Cloud`
      : lang === 'ko'
        ? `AI 모델 순위·리더보드 (${monthLabel}) — 로컬+클라우드 통합`
        : copy.metaTitle;

  const dynamicDescription =
    lang === 'en'
      ? `${monthLabel} AI model ranking: ${top1}, ${top2} and ${top3} lead the combined leaderboard. Compare local vs cloud AI by benchmark, price and hardware. Updated weekly.`
      : lang === 'ko'
        ? `${monthLabel} AI 모델 순위: ${top1}, ${top2}, ${top3} 및 오픈웨이트 로컬 AI 최강자를 벤치마크·가격·필요 VRAM 기준으로 한눈에 비교합니다.`
        : copy.metaDescription;

  return buildPageMetadata({
    locale: lang,
    subpath: '/rankings/',
    title: dynamicTitle,
    description: dynamicDescription,
  });
}

export default async function RankingsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const copy = getRankingsUiCopy(lang);
  const isKo = lang === 'ko';
  const monthLabel = formatMonthLabel(RANKINGS.lastSynced, lang);
  const { top1, top2, top3, openAiModel, bestLocal, secondLocal, singleGpuLocal, combinedTop } =
    getDynamicLeaders();

  const heroTitle =
    lang === 'en'
      ? `AI Ranking: Best AI Models Ranked (${monthLabel})`
      : lang === 'ko'
        ? `AI 모델 순위·리더보드 (${monthLabel}) — 로컬 + 클라우드 통합`
        : copy.heroTitle;

  const faqs = isKo
    ? [
        {
          q: '지금 현존하는 전 세계 1위 AI 모델은 무엇인가요?',
          a: `${monthLabel} 기준 통합 순위 1위는 ${top1}, 2위는 ${top2}(LMArena 텍스트·웹개발 1위), 3위는 ${top3}입니다. 벤치마크가 갱신될 때마다 매주 업데이트됩니다.`,
        },
        {
          q: 'ChatGPT(OpenAI)는 현재 AI 순위에서 몇 위인가요?',
          a: `ChatGPT 최신 플래그십인 ${openAiModel}는 ${monthLabel} 기준 통합 2위(Artificial Analysis v5.1 61점, 1위 Claude Opus 5.6은 65점)이며 LMArena 텍스트·웹개발 부문 1위를 기록 중입니다.`,
        },
        {
          q: '집 PC나 맥북에서 돌릴 수 있는 최고의 로컬 LLM은 무엇인가요?',
          a: `8GB GPU(RTX 4060)는 Qwen 3.5 9B, 12GB GPU(RTX 3060/4070)는 Gemma 4 12B, 16GB GPU·24GB 맥은 Gemma 4 26B-A4B 또는 DeepSeek-R1 14B, 단일 24GB GPU·32GB 맥은 Qwen 4 35B-A3B / Qwen 3.8 27B / EXAONE 4.5 33B가 최고 균형을 보입니다.`,
        },
        {
          q: '로컬 오픈웨이트 AI가 ChatGPT나 Claude 수준에 근접했나요?',
          a: `${bestLocal}·${secondLocal} 등 최상위 오픈웨이트 모델도 종합 지능 지수에서는 아직 유료 최상위 모델과 차이가 있습니다(Artificial Analysis 43점 대 65점). 다만 문서 요약·번역·간단한 코딩처럼 범위가 정해진 작업은 로컬 모델로도 충분한 경우가 많습니다. 핵심 선택 기준은 기기 비용 vs 월 구독료와 보안입니다.`,
        },
      ]
    : [
        {
          q: 'What is the #1 AI model right now?',
          a: `As of ${monthLabel}, ${top1} leads the combined ranking, with ${top2} second (#1 on LMArena Text & WebDev) and ${top3} third. Rankings sync weekly as benchmark data updates.`,
        },
        {
          q: 'Where does ChatGPT rank among AI models?',
          a: `${openAiModel}, powering ChatGPT's flagship tier, ranks #2 in our combined ranking (Artificial Analysis v5.1: 61, vs 65 for Claude Opus 5.6) and #1 on LMArena Text and WebDev as of ${monthLabel}.`,
        },
        {
          q: 'What is the best local LLM I can run at home?',
          a: `It depends on your safe usable VRAM: 8GB cards run Qwen 3.5 9B smoothly, 12GB opens Gemma 4 12B, 16GB/24GB Macs shine with Gemma 4 26B-A4B & DeepSeek-R1 14B, and 24GB–32GB GPUs reach Qwen 4 35B-A3B and Qwen 3.8 27B.`,
        },
        {
          q: 'Are local AI models as good as ChatGPT or Claude?',
          a: `Flagship open-weight models (${bestLocal}, ${secondLocal}) still trail the best cloud models on overall intelligence (43 vs 65 on Artificial Analysis), but are often good enough for focused jobs such as summaries, translation and simple coding, with full privacy. Compare total hardware + electricity cost against monthly subscriptions in our PC vs Cloud calculator.`,
        },
      ];

  const vramPicks = [
    {
      vram: '8 GB VRAM (RTX 4060 / 3070)',
      safeMem: '~7 GB',
      slug: 'qwen-3-5-9b',
      modelName: 'Qwen 3.5 9B',
      alt: 'Gemma 4 E2B / Llama 3.1 8B',
      bestFor: isKo ? '일상 대화·번역·요약 (8GB 표준)' : 'Everyday chat, summaries & fast coding',
    },
    {
      vram: '12 GB VRAM (RTX 3060 / 4070) · 16GB Mac',
      safeMem: '~11 GB',
      slug: 'gemma-4-12b',
      modelName: 'Gemma 4 12B (Multimodal)',
      alt: 'DeepSeek-R1 Distill 14B',
      bestFor: isKo ? '이미지·음성 통합 멀티모달 · 256K 문맥' : 'Text + vision + audio multimodal & 256K context',
    },
    {
      vram: '16 GB VRAM (RTX 5080 / 4080) · 24GB Mac',
      safeMem: '~15–16.8 GB',
      slug: 'gemma-4-26b-a4b',
      modelName: 'Gemma 4 26B-A4B (MoE 3.8B Active)',
      alt: 'DeepSeek-R1 Distill Qwen 14B',
      bestFor: isKo ? '초고속 MoE 대화·추론·코딩 스위트스팟' : 'Blazing MoE speed with 26B depth & thinking',
    },
    {
      vram: '24–32 GB VRAM (RTX 4090 / 5090) · 32–64GB Mac',
      safeMem: '~23–44 GB',
      slug: 'qwen-4-35b-a3b',
      modelName: 'Qwen 4 35B-A3B / Qwen 3.8 27B',
      alt: 'Qwen 3 Coder 30B-A3B · EXAONE 4.5 33B',
      bestFor: isKo ? '단일 워크스테이션 최강 로컬 LLM·코딩 에이전트' : 'Best single-GPU reasoning, 1M context & coding agents',
    },
  ];

  const topGpus = [
    {
      slug: 'rtx-5090-32gb',
      name: 'NVIDIA RTX 5090 (32GB)',
      spec: '31 GB safe · 1,792 GB/s',
      tier: isKo ? '소비자 GPU 속도·용량 1위 (32B+ 쾌적)' : '#1 Consumer GPU (32B–35B MoE blazing fast)',
    },
    {
      slug: 'rtx-5080-16gb',
      name: 'NVIDIA RTX 5080 (16GB)',
      spec: '15 GB safe · 960 GB/s',
      tier: isKo ? '14B~26B MoE 초고속 가성비 게이밍+AI' : 'Fast 14B–26B MoE sweet spot at half 5090 price',
    },
    {
      slug: 'mac-studio-m5-max-128gb',
      name: 'Mac Studio M5 Max (128GB)',
      spec: '89.6 GB safe · 614 GB/s',
      tier: isKo ? '단일 사용자 70B+ 조용한 최고 속도' : 'Fastest quiet single-user 70B+ workstation',
    },
    {
      slug: 'nvidia-dgx-spark-128gb',
      name: 'NVIDIA DGX Spark (128GB)',
      spec: '89.6 GB safe · 273 GB/s',
      tier: isKo ? '네이티브 CUDA · 70B 파인튜닝 · FP4 200B' : 'Native CUDA, 70B LoRA fine-tuning & FP4 up to 200B',
    },
    {
      slug: 'mac-mini-m4-24gb',
      name: 'Mac mini M4 (24GB)',
      spec: '16.8 GB safe · 120 GB/s',
      tier: isKo ? '월 3~4천원 전기료 24시간 입문 홈 AI 서버' : 'Silent 24/7 14B–26B MoE starter home AI node',
    },
    {
      slug: 'rtx-3060-12gb',
      name: 'NVIDIA RTX 3060 (12GB)',
      spec: '11 GB safe · 360 GB/s',
      tier: isKo ? '가성비 중고 12GB VRAM 입문 최강' : 'Budget 12GB VRAM king for 9B–14B models',
    },
  ];

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: heroTitle,
    description: copy.metaDescription,
    url: buildCanonicalUrl(`/${lang}/rankings/`),
    publisher: { '@type': 'Organization', name: SITE_NAME },
    itemListElement: combinedTop.slice(0, 10).map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: `${entry.name} (${entry.track.toUpperCase()} · ${entry.scoreDisplay})`,
      url: entry.localModelSlug
        ? buildCanonicalUrl(`/${lang}/model/${entry.localModelSlug}/`)
        : entry.officialUrl,
    })),
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: SITE_NAME,
        item: buildCanonicalUrl(`/${lang}/`),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: copy.navLabel,
        item: buildCanonicalUrl(`/${lang}/rankings/`),
      },
    ],
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([itemListJsonLd, faqJsonLd, breadcrumbJsonLd]),
        }}
      />

      {/* Hero with Answer-First Summary */}
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-emerald-900 p-7 text-white shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-amber-200">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.badge}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40">
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            {copy.lastSyncedLabel}: {RANKINGS.lastSynced}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          {heroTitle}
        </h1>
        <p className="mt-3 max-w-4xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {isKo
            ? `${RANKINGS.lastSynced} 기준 전 세계 AI 종합 순위는 ${top1}, ${top2}, ${top3}가 최상위 3강을 형성하고 있으며, 오픈웨이트 로컬 AI는 ${bestLocal}와 ${secondLocal}가 선두를 달리고 있습니다. LMArena · Artificial Analysis · SWE-bench Verified · Hugging Face 실측 데이터를 한 표에서 비교하고 내 PC에서 실행 가능한지 바로 확인하세요.`
            : `As of ${RANKINGS.lastSynced}, the top AI models overall are ${top1}, ${top2}, and ${top3}, followed by leading open-weight models ${bestLocal} and ${secondLocal}. Compare local and cloud AI side by side using LMArena, Artificial Analysis, SWE-bench Verified, and Hugging Face data—and check what hardware each local model actually needs.`}
        </p>

        {/* Answer-First 4-Card Executive Summary */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs ring-1 ring-white/15">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
              {isKo ? '종합 1위 (Cloud)' : 'Best Overall (Cloud)'}
            </p>
            <p className="mt-1 text-sm font-extrabold text-white">{top1}</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs ring-1 ring-white/15">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
              {isKo ? 'ChatGPT / OpenAI 최고 모델' : 'Best ChatGPT / OpenAI'}
            </p>
            <p className="mt-1 text-sm font-extrabold text-white">
              {openAiModel} · LMArena #1
            </p>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs ring-1 ring-white/15">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
              {isKo ? '오픈웨이트 로컬 1위' : 'Best Open-Weight Local'}
            </p>
            <p className="mt-1 text-sm font-extrabold text-white">{bestLocal}</p>
          </div>
          <Link
            href={`/${lang}/model/qwen-4-35b-a3b/`}
            className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs ring-1 ring-white/15 transition hover:bg-white/20"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-200">
              {isKo ? '단일 24GB GPU 최강 로컬' : 'Best Single 24GB GPU Local'}
            </p>
            <p className="mt-1 text-sm font-extrabold text-white">{singleGpuLocal} →</p>
          </Link>
        </div>
      </section>

      {/* Interactive Local vs Cloud Rankings Explorer */}
      <RankingsExplorer locale={lang} catalog={localizeForClient(RANKINGS, lang)} />

      {/* Best Local LLM by VRAM Table (targets: best local llm, local llm ranking) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 dark:text-white">
              <Sparkles className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>
                {isKo
                  ? `VRAM 용량별 최고의 로컬 LLM 추천 (${monthLabel})`
                  : `Best Local LLM Models Ranked by VRAM (${monthLabel})`}
              </span>
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              {isKo
                ? '최고의 로컬 LLM은 내 그래픽카드·맥 메모리에 따라 달라집니다. 8GB는 9B, 12GB는 12B 멀티모달, 16GB는 26B MoE, 24GB+는 35B MoE가 최적입니다 (Q4_K_M·OS 여유분 반영).'
                : 'The best local LLM depends on your VRAM: 8GB cards run 9B models smoothly, 12GB opens 12B multimodal, 16GB unlocks 26B MoE & 14B reasoning, and 24GB reaches 35B-class MoE models (Q4_K_M with OS headroom).'}
            </p>
          </div>
          <Link
            href={`/${lang}/`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
          >
            <span>{isKo ? '내 PC VRAM 3초 자동 진단' : 'Check My PC VRAM Free'}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <th className="px-4 py-3">{isKo ? '하드웨어 / VRAM 구간' : 'Hardware / VRAM Tier'}</th>
                <th className="px-4 py-3">{isKo ? '안전 가용' : 'Safe Mem'}</th>
                <th className="px-4 py-3">{isKo ? '1순위 추천 로컬 LLM' : '#1 Local LLM Pick'}</th>
                <th className="px-4 py-3">{isKo ? '주요 대안' : 'Strong Alternatives'}</th>
                <th className="px-4 py-3">{isKo ? '최적 용도' : 'Best For'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {vramPicks.map((row) => (
                <tr key={row.slug} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{row.vram}</td>
                  <td className="px-4 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                    {row.safeMem}
                  </td>
                  <td className="px-4 py-3 font-bold">
                    <Link
                      href={`/${lang}/model/${row.slug}/`}
                      className="text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {row.modelName} →
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{row.alt}</td>
                  <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{row.bestFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Where Does ChatGPT Rank? + AI Benchmarks Explained */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <MessageSquare className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>
              {isKo ? 'ChatGPT는 지금 AI 순위에서 몇 위인가요?' : 'Where Does ChatGPT Rank Right Now?'}
            </span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {isKo
              ? `ChatGPT 최상위 티어를 구동하는 ${openAiModel}(2026년 12월 11일 공개)는 Artificial Analysis 지능 지수 v5.1에서 61점으로 Claude Opus 5.6(65점)·Claude Fable 5.2(62점)의 뒤를 잇고, 작업당 비용은 $8.71로 Opus 5.6($11.54)보다 약 25% 낮습니다(2026년 12월 26일 확인). 특히 LMArena 블라인드 선호도 텍스트(Max)·웹개발(WebDev) 부문에서는 단독 1위를 기록 중입니다.`
              : `${openAiModel} (released Dec 11, 2026)—the flagship model behind ChatGPT—scores 61 on the Artificial Analysis Intelligence Index v5.1, behind Claude Opus 5.6 (65) and Claude Fable 5.2 (62), at about 25% lower cost per task than Opus 5.6 ($8.71 vs $11.54, checked Dec 26, 2026), and holds #1 on LMArena Text (Max) and WebDev.`}
          </p>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {isKo
              ? '장기 자율 코딩 에이전트·복합 문서 작성은 Claude Opus 5.6이 앞서며, 100만 토큰 영상·음성·PDF 멀티모달 분석은 Google Gemini 4(Google AI Pro 이상)가 강점입니다.'
              : 'Pick Claude Opus 5.6 for long-horizon coding agents and nuanced writing, GPT-6.3 Astra for WebDev, science, and cost-efficient reasoning, or Gemini 4 for native 1M-token video/audio/PDF analysis.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/${lang}/cloud-ai/`}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <span>{isKo ? 'ChatGPT · Claude · Gemini 0원/유료 비교' : 'Compare ChatGPT vs Claude vs Gemini Plans'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <BookOpen className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>
              {isKo ? 'AI 벤치마크마다 순위가 다른 이유 (핵심 지표 해설)' : 'AI Benchmarks Explained: Why Leaderboards Differ'}
            </span>
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            <li>
              <strong className="text-slate-900 dark:text-white">Artificial Analysis Index:</strong>{' '}
              {isKo
                ? '추론·수학·코딩·지식·비용 효율을 종합한 객관적 복합 지수.'
                : 'Composite score blending reasoning, math, coding, knowledge, and speed/cost.'}
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">LMArena (Chatbot Arena):</strong>{' '}
              {isKo
                ? '실제 사람들이 모델 이름을 가린 블라인드 투표로 뽑은 체감 만족도(Elo).'
                : 'Blind human side-by-side Elo votes capturing real-world style and helpfulness.'}
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">SWE-bench Verified &amp; Terminal-Bench:</strong>{' '}
              {isKo
                ? '실제 GitHub 이슈 수정·터미널 코딩 에이전트 해결률을 측정.'
                : 'Real GitHub issue resolution and multi-step terminal agent execution rates.'}
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Hugging Face Open ASR / Image &amp; Video Arenas:</strong>{' '}
              {isKo
                ? '음성인식 오류율(WER) 및 이미지·영상 블라인드 화질 평가.'
                : 'Word error rate (WER) for speech models and blind visual Elo for image/video.'}
            </li>
          </ul>
        </section>
      </div>

      {/* GPU & Mac Ranking Summary for Local AI (targets: gpu ranking, rtx 5090 vs 5080, mac studio vs dgx spark) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 dark:text-white">
              <Cpu className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>
                {isKo ? '로컬 AI용 GPU · Mac 하드웨어 순위 요약' : 'GPU & Mac Ranking for Local AI (2026)'}
              </span>
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {isKo
                ? '로컬 LLM 속도는 메모리 용량(모델 적재 여부)과 메모리 대역폭(tok/s)이 결정합니다.'
                : 'Local LLM capability is governed by safe memory capacity (what fits) and memory bandwidth (tok/s generation speed).'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/${lang}/guides/rtx-5090-vs-rtx-5080-local-ai/`}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
            >
              {isKo ? 'RTX 5090 vs 5080 비교 가이드 →' : 'RTX 5090 vs 5080 for Local AI →'}
            </Link>
            <Link
              href={`/${lang}/roi/`}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              {isKo ? 'Mac Studio vs DGX Spark 계산기 →' : 'Mac Studio vs DGX Spark Calculator →'}
            </Link>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topGpus.map((gpu) => (
            <Link
              key={gpu.slug}
              href={`/${lang}/device/${gpu.slug}/`}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-blue-600"
            >
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">{gpu.name}</p>
              <p className="mt-1 font-mono text-xs text-blue-600 dark:text-blue-400">{gpu.spec}</p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{gpu.tier}</p>
            </Link>
          ))}
        </div>
      </section>

      <AdSlot slotId="rankings-mid-leaderboard" variant="horizontal" />

      {/* FAQ Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <HelpCircle className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {isKo ? 'AI 모델 순위 자주 묻는 질문 (FAQ)' : 'AI Model Ranking FAQ'}
          </h2>
        </div>
        <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800">
          {faqs.map((faq, idx) => (
            <details key={idx} className="group py-4 first:pt-0 last:pb-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400">
                <span>{faq.q}</span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Share Bar */}
      <SocialShareBar
        locale={lang}
        url={buildCanonicalUrl(`/${lang}/rankings/`)}
        title={heroTitle}
        hashtags={['AIRanking', 'LocalAI', 'LLM', 'AISpecLab']}
      />

      {/* Hardware Scanner CTA */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-blue-600 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-lg font-extrabold">{copy.scannerBannerTitle}</h2>
          <p className="mt-1 text-sm text-blue-100">{copy.scannerBannerSubtitle}</p>
        </div>
        <Link
          href={`/${lang}/`}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
        >
          <span>{copy.scannerBannerCta}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <AdSlot slotId="rankings-bottom-rectangle" variant="rectangle" />
    </div>
  );
}
