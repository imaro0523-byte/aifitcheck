import Link from 'next/link';
import { ExternalLink, Globe2, ShieldCheck, Sparkles } from 'lucide-react';
import type { Locale } from '@/types/schema';

interface RegionalAccessBannerProps {
  locale: Locale;
  context?: 'home' | 'cloud-ai';
}

export function RegionalAccessBanner({
  locale,
  context = 'home',
}: RegionalAccessBannerProps) {
  if (locale === 'zh-cn') {
    return (
      <section
        aria-label="中国大陆网络访问与免费模型直连指南"
        className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-blue-50/70 p-4 shadow-2xs sm:p-5 dark:border-emerald-900/60 dark:from-emerald-950/30 dark:via-teal-950/20 dark:to-blue-950/25"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            中国大陆网络优化指引
          </span>
          <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            100% 浏览器本地检测 · 零 Google 字体/API 阻塞 · 无需翻墙直连官方源
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-200/80 bg-white/90 p-3 dark:border-emerald-900/50 dark:bg-slate-900/80">
            <p className="font-bold text-slate-900 dark:text-white">
              1. Hugging Face 打不开？改用官方魔搭社区下载模型权重
            </p>
            <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
              下载 Qwen、DeepSeek、Llama 等开源 GGUF 权重时，优先选择阿里巴巴官方开源社区，避开搜索假广告。
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <a
                href="https://modelscope.cn"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white transition hover:bg-emerald-700"
              >
                <span>魔搭社区 ModelScope</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                href="https://ollama.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold text-slate-700 transition hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <span>Ollama 官网</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="rounded-xl border border-blue-200/80 bg-white/90 p-3 dark:border-blue-900/50 dark:bg-slate-900/80">
            <p className="font-bold text-slate-900 dark:text-white">
              2. 国内无需梯子可直连的官方免费云端 AI
            </p>
            <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
              {context === 'cloud-ai'
                ? '如果访问国际版 ChatGPT/Claude/Gemini 受限，可直接用以下官方免费主力搭配本地隐私模型：'
                : '电脑显存不足或不想折腾本地部署？直接用以下国内直连官方免费云端 AI：'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <a
                href="https://chat.deepseek.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-bold text-blue-700 transition hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
              >
                <span>DeepSeek 官网</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                href="https://chat.qwen.ai"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-bold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300"
              >
                <span>通义千问 Qwen</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                href="https://kimi.moonshot.cn"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold text-slate-700 transition hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <span>Kimi 长文档</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (locale === 'zh-tw') {
    return (
      <section
        aria-label="台灣與繁體中文使用者快速導覽"
        className="flex flex-col gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-blue-900/60 dark:bg-blue-950/25"
      >
        <div className="flex items-start gap-2.5">
          <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <div>
            <p className="font-bold text-slate-900 dark:text-white">
              台灣／港澳繁體中文最佳化 · 支援新台幣 (NT$) 買機 vs 訂閱試算
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-300">
              所有顯示卡 VRAM 與 Mac 統一記憶體數據均採台灣慣用術語，並定期驗證官方安全載點以防搜尋假廣告。
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            href="/zh-tw/roi/"
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white transition hover:bg-blue-700"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>新台幣 NT$ 買機試算</span>
          </Link>
        </div>
      </section>
    );
  }

  if (locale === 'vi' || locale === 'id' || locale === 'th') {
    const seaCopy = {
      vi: {
        badge: 'Tối ưu cho Laptop 8–16GB & Android tại Việt Nam',
        body: 'Máy VRAM nhỏ vẫn chạy mượt mô hình 4B–8B (Qwen / Llama / DeepSeek) hoặc kết hợp Combo Cloud AI miễn phí 0đ & tính giá máy bằng VNĐ.',
        cloudCta: 'Combo Cloud AI 0đ',
        roiCta: 'Tính giá máy bằng VNĐ',
      },
      id: {
        badge: 'Dioptimalkan untuk Laptop 8–16GB & HP Android di Indonesia',
        body: 'Laptop VRAM kecil tetap bisa menjalankan model ringan 4B–8B atau memakai Kombinasi Cloud AI Rp0/bulan & kalkulator perangkat dalam Rupiah.',
        cloudCta: 'Combo Cloud AI Rp0',
        roiCta: 'Hitung Harga dalam Rp',
      },
      th: {
        badge: 'ปรับให้เหมาะกับโน้ตบุ๊ก 8–16GB และมือถือ Android ในไทย',
        body: 'เครื่อง VRAM น้อยยังรันโมเดลเบา 4B–8B ได้ลื่น หรือใช้ชุด Cloud AI ฟรี 0 บาท และคำนวณคุ้มทุนซื้อเครื่องเป็นเงินบาทได้ทันที',
        cloudCta: 'ชุด Cloud AI ฟรี 0฿',
        roiCta: 'คำนวณราคาเป็นเงินบาท',
      },
    }[locale];

    return (
      <section
        aria-label={seaCopy.badge}
        className="flex flex-col gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/70 p-4 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-teal-900/60 dark:bg-teal-950/25"
      >
        <div className="flex items-start gap-2.5">
          <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          <div>
            <p className="font-bold text-slate-900 dark:text-white">{seaCopy.badge}</p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-300">{seaCopy.body}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {context !== 'cloud-ai' && (
            <Link
              href={`/${locale}/cloud-ai/`}
              className="rounded-lg bg-teal-600 px-3 py-1.5 font-bold text-white transition hover:bg-teal-700"
            >
              {seaCopy.cloudCta}
            </Link>
          )}
          <Link
            href={`/${locale}/roi/`}
            className="rounded-lg border border-teal-300 bg-white px-3 py-1.5 font-bold text-teal-800 transition hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-900 dark:text-teal-200"
          >
            {seaCopy.roiCta}
          </Link>
        </div>
      </section>
    );
  }

  return null;
}

export function ChinaModelScopeHint({
  locale,
  modelName,
}: {
  locale: Locale;
  modelName: string;
}) {
  if (locale !== 'zh-cn') return null;
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
      <p className="font-bold text-emerald-900 dark:text-emerald-200">
        🇨🇳 中国大陆高速直连提示（替代 Hugging Face）
      </p>
      <p className="mt-1 leading-relaxed text-emerald-800 dark:text-emerald-300">
        若无法直接访问 Hugging Face，可在阿里巴巴官方开源社区{' '}
        <a
          href={`https://modelscope.cn/search?search=${encodeURIComponent(modelName)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold underline hover:text-emerald-600"
        >
          魔搭社区 ModelScope 搜索 {modelName}
        </a>{' '}
        获取官方同名 GGUF 权重，或直接通过官方 Ollama 客户端拉取。
      </p>
    </div>
  );
}
