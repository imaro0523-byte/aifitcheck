'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
} from 'lucide-react';
import type { DeepScanParseResult, DeviceSpec, Dictionary } from '@/types/schema';
import {
  MACOS_DEEP_SCAN_COMMAND,
  parseDeepScanText,
  WINDOWS_DEEP_SCAN_COMMAND,
} from '@/lib/deep-scan-parser';

interface DualGpuBannerProps {
  visible: boolean;
  forceAccordionOpen?: boolean;
  devices: DeviceSpec[];
  dict: Dictionary;
  onJumpToPicker: () => void;
  onApplyDeepScan: (parsed: DeepScanParseResult) => void;
}

export function DualGpuBanner({
  visible,
  forceAccordionOpen = false,
  devices,
  dict,
  onJumpToPicker,
  onApplyDeepScan,
}: DualGpuBannerProps) {
  const [accordionOpen, setAccordionOpen] = useState(forceAccordionOpen);
  const [osTab, setOsTab] = useState<'windows' | 'macos'>('windows');
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [pasteValue, setPasteValue] = useState('');
  const [parseFeedback, setParseFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const copy = dict.dualGpuAlert;
  const activeCommand =
    osTab === 'windows' ? WINDOWS_DEEP_SCAN_COMMAND : MACOS_DEEP_SCAN_COMMAND;

  const isExpanded = visible ? accordionOpen : forceAccordionOpen || accordionOpen;

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(activeCommand);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleParse = () => {
    const result = parseDeepScanText(pasteValue, devices);
    if (!result.success) {
      setParseFeedback({ type: 'error', message: copy.parseError });
      return;
    }
    onApplyDeepScan(result);
    const summaryBits = [
      result.gpuName,
      result.vramGB ? `${result.vramGB}GB VRAM` : null,
      result.ramGB ? `${result.ramGB}GB RAM` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    setParseFeedback({
      type: 'success',
      message: `${copy.parseSuccess}${summaryBits ? ` (${summaryBits})` : ''}`,
    });
  };

  if (!visible && !isExpanded) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setAccordionOpen(true)}
          data-testid="open-deep-scan-trigger"
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-950"
        >
          <Terminal className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>{copy.optionBButton}</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Dual GPU & Deep Scan Protection"
      data-testid="dual-gpu-banner"
      className="rounded-2xl border border-amber-300 bg-amber-50/90 p-5 shadow-xs dark:border-amber-800/70 dark:bg-amber-950/35"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-6 w-6 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-bold text-amber-950 dark:text-amber-100">
              {copy.title}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-amber-900/90 dark:text-amber-200/90">
              {copy.body}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={onJumpToPicker}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.optionAButton}</span>
        </button>

        <button
          type="button"
          onClick={() => setAccordionOpen((prev) => !prev)}
          data-testid="toggle-option-b"
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-white px-4 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-slate-800"
        >
          <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.optionBButton}</span>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-5 grid grid-cols-1 gap-5 border-t border-amber-200 pt-5 lg:grid-cols-2 dark:border-amber-800/60">
          {/* Option B-1: Visual 3-Step Task Manager Guide */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {copy.b1Title}
            </h3>

            {/* Lightweight Vector Visual Illustration of Task Manager GPU 1 */}
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-950 p-3 text-[11px] text-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 text-[10px] text-slate-400">
                <span>Task Manager · Performance</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-amber-300">
                  Ctrl + Shift + Esc
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <div className="rounded bg-slate-900 px-2 py-1 text-slate-400">
                    GPU 0 · Intel UHD
                  </div>
                  <div className="rounded border border-emerald-500/70 bg-emerald-950/60 px-2 py-1 font-semibold text-emerald-300">
                    GPU 1 · RTX 4060
                  </div>
                </div>
                <div className="col-span-2 rounded bg-slate-900 p-2">
                  <p className="font-semibold text-white">NVIDIA GeForce RTX 4060</p>
                  <p className="mt-1 text-[10px] text-emerald-400">
                    Dedicated GPU Memory: 8.0 GB
                  </p>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full w-3/4 rounded-full bg-emerald-500" />
                  </div>
                </div>
              </div>
            </div>

            <ol className="mt-3 space-y-2 text-xs text-slate-700 dark:text-slate-300">
              {copy.b1Steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Option B-2: Anti-ClickFix Transparent Read-Only Deep Scan */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {copy.b2Title}
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {copy.b2SafetyBadge}
              </span>
            </div>

            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {copy.b2Subtitle}
            </p>

            {/* OS Command Switcher */}
            <div className="mt-3 flex gap-1.5">
              <button
                type="button"
                onClick={() => setOsTab('windows')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  osTab === 'windows'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {copy.windowsTab}
              </button>
              <button
                type="button"
                onClick={() => setOsTab('macos')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  osTab === 'macos'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {copy.macosTab}
              </button>
            </div>

            <div className="mt-2 rounded-lg border border-slate-200 bg-slate-950 p-3 dark:border-slate-700">
              <code className="block max-h-24 overflow-y-auto break-all font-mono text-[11px] leading-relaxed text-emerald-300">
                {activeCommand}
              </code>
              <button
                type="button"
                onClick={handleCopyCommand}
                className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-blue-600"
              >
                {copiedCmd ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{copy.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copy.copyCommand}</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-3 space-y-2">
              <label
                htmlFor="deep-scan-paste-input"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {copy.pasteLabel}
              </label>
              <textarea
                id="deep-scan-paste-input"
                data-testid="deep-scan-textarea"
                rows={3}
                value={pasteValue}
                onChange={(e) => {
                  setPasteValue(e.target.value);
                  setParseFeedback(null);
                }}
                placeholder={copy.pastePlaceholder}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleParse}
                data-testid="deep-scan-parse-btn"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
              >
                <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.parseButton}</span>
              </button>

              {parseFeedback && (
                <p
                  data-testid="deep-scan-feedback"
                  className={`text-xs font-medium ${
                    parseFeedback.type === 'success'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {parseFeedback.message}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
