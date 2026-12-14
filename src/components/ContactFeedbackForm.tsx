'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Check,
  Copy,
  ExternalLink,
  Lightbulb,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import type { Locale } from '@/types/schema';
import { REPORT_ISSUE_BASE_URL } from '@/lib/site-config';

type ReportKind = 'spec-correction' | 'idea-request' | 'scam-report' | 'general';

interface ContactFeedbackFormProps {
  locale: Locale;
}

const COPY_MAP: Partial<
  Record<
    Locale,
    {
      title: string;
      subtitle: string;
      promise: string;
      kindLabel: string;
      kinds: Record<ReportKind, { label: string; prefix: string; placeholder: string }>;
      targetLabel: string;
      targetPlaceholder: string;
      detailLabel: string;
      sourceLabel: string;
      sourcePlaceholder: string;
      submitBtn: string;
      copyBtn: string;
      copiedBtn: string;
    }
  >
> = {
  ko: {
    title: '오류 제보 · 개선 아이디어 보내기',
    subtitle:
      '틀린 스펙/가격, 깨진 링크, 추가했으면 하는 기기·기능 아이디어를 알려주시면 사실 확인 후 운영자 검토를 거쳐 빠르게 반영합니다.',
    promise:
      '검증 & 정직 반영 원칙: 틀린 정보는 확인 즉시 고치고 고마움을 남깁니다. 확인이 더 필요한 내용은 솔직하게 확인 중이라고 안내합니다.',
    kindLabel: '문의 종류 선택',
    kinds: {
      'spec-correction': {
        label: '오류 · 스펙/가격 정정',
        prefix: '[오류 제보]',
        placeholder: '예: 맥미니 M4 Pro 대역폭/가격이 최신 기준과 다릅니다...',
      },
      'idea-request': {
        label: '개선 아이디어 · 기기 추가',
        prefix: '[개선 아이디어]',
        placeholder: '예: RTX 5060 Ti 16GB 모델도 추가해 주시면 좋겠습니다...',
      },
      'scam-report': {
        label: '가짜 광고 · 사기 링크 신고',
        prefix: '[사기·링크 신고]',
        placeholder: '예: 구글 검색 상단에 가짜 Ollama 다운로드 광고가 뜹니다...',
      },
      general: {
        label: '기타 문의',
        prefix: '[문의]',
        placeholder: '궁금한 점이나 제안을 편하게 적어주세요.',
      },
    },
    targetLabel: '관련 페이지 · 기기 · 모델명 (선택)',
    targetPlaceholder: '예: Mac mini M4 24GB, /ko/roi/, Qwen 2.5 32B',
    detailLabel: '상세 내용',
    sourceLabel: '참고 출처 URL (있다면 선택 입력)',
    sourcePlaceholder: 'https://...',
    submitBtn: '제보서 자동 작성해서 접수하기 (GitHub)',
    copyBtn: '작성 내용 복사',
    copiedBtn: '복사됨!',
  },
  en: {
    title: 'Report an Error or Suggest an Improvement',
    subtitle:
      'Spotted an outdated spec/price, broken link, or have a feature/device request? Every report is fact-checked and reviewed before updating AISpecLab.',
    promise:
      'Honest Review Promise: If we got a fact wrong, we admit it, fix it promptly, and thank you. If we are unsure, we say so honestly while we verify.',
    kindLabel: 'Report Type',
    kinds: {
      'spec-correction': {
        label: 'Error / Spec or Price Fix',
        prefix: '[Spec Fix]',
        placeholder: 'e.g., Memory bandwidth or street price for X looks outdated...',
      },
      'idea-request': {
        label: 'Idea / New Device or Model',
        prefix: '[Feature Idea]',
        placeholder: 'e.g., Please add GPU/Mac model X or feature Y...',
      },
      'scam-report': {
        label: 'Broken / Scam Ad Link',
        prefix: '[Scam / Link]',
        placeholder: 'e.g., Fake ad clone or broken official download URL...',
      },
      general: {
        label: 'General Inquiry',
        prefix: '[Inquiry]',
        placeholder: 'Share your question or feedback here.',
      },
    },
    targetLabel: 'Related Page, Device, or Model (Optional)',
    targetPlaceholder: 'e.g., Mac mini M4 24GB, /en/roi/, DGX Spark',
    detailLabel: 'Details',
    sourceLabel: 'Reference / Official Source URL (Optional)',
    sourcePlaceholder: 'https://...',
    submitBtn: 'Open Pre-Filled Report on GitHub',
    copyBtn: 'Copy Formatted Report',
    copiedBtn: 'Copied!',
  },
};

const KIND_ICON: Record<ReportKind, typeof Bug> = {
  'spec-correction': Bug,
  'idea-request': Lightbulb,
  'scam-report': AlertTriangle,
  general: MessageSquare,
};

export function ContactFeedbackForm({ locale }: ContactFeedbackFormProps) {
  const copy = COPY_MAP[locale] ?? COPY_MAP.en!;
  const [kind, setKind] = useState<ReportKind>('spec-correction');
  const [target, setTarget] = useState('');
  const [details, setDetails] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const kindInfo = copy.kinds[kind];
  const issueTitle = `${kindInfo.prefix} ${target.trim() || 'AISpecLab Feedback'}`;
  const issueBody = [
    `- **Category:** ${kind}`,
    `- **Locale:** ${locale}`,
    `- **Page / Device / Model:** ${target.trim() || '(not specified)'}`,
    `- **Reference URL:** ${sourceUrl.trim() || '(none)'}`,
    '',
    '### Details',
    details.trim() || '(please write your details here)',
  ].join('\n');

  const submitHref = `${REPORT_ISSUE_BASE_URL}?labels=${encodeURIComponent(
    `user-feedback,${kind}`
  )}&title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${issueTitle}\n\n${issueBody}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
        {copy.title}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {copy.subtitle}
      </p>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>{copy.promise}</span>
      </div>

      {/* Category Pills */}
      <div className="mt-5">
        <span className="block text-xs font-bold text-slate-600 dark:text-slate-300">
          {copy.kindLabel}
        </span>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(copy.kinds) as ReportKind[]).map((k) => {
            const Icon = KIND_ICON[k];
            const active = kind === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-start text-xs font-bold transition ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.kinds[k].label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inputs */}
      <div className="mt-4 space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            {copy.targetLabel}
          </label>
          <input
            type="text"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={copy.targetPlaceholder}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            {copy.detailLabel}
          </label>
          <textarea
            rows={4}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={kindInfo.placeholder}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            {copy.sourceLabel}
          </label>
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder={copy.sourcePlaceholder}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <a
          href={submitHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
        >
          <span>{copy.submitBtn}</span>
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>{copy.copiedBtn}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>{copy.copyBtn}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
