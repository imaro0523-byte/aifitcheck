'use client';

import { useMemo, useState } from 'react';
import {
  ChevronDown,
  Cpu,
  Layers,
  Laptop,
  Monitor,
  RotateCcw,
  Search,
  Smartphone,
  X,
} from 'lucide-react';
import type {
  DeviceCategory,
  DeviceSpec,
  Dictionary,
  Locale,
  MultiGpuCount,
} from '@/types/schema';
import { getUiEnhancementsCopy } from '@/lib/ui-enhancements-i18n';

interface DevicePickerProps {
  locale: Locale;
  devices: DeviceSpec[];
  selectedSlug: string | null;
  selectedDeviceName?: string | null;
  isPresetActive: boolean;
  detectedDeviceName: string | null;
  ramGB: number;
  gpuCount: MultiGpuCount;
  supportsMultiGpu: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  dict: Dictionary;
  onSelectDevice: (device: DeviceSpec) => void;
  onResetToDetected: () => void;
  onChangeRam: (ramGB: number) => void;
  onChangeGpuCount: (count: MultiGpuCount) => void;
}

const POPULAR_SLUGS = [
  'rtx-4060-8gb',
  'rtx-3060-12gb',
  'macbook-air-m4-16gb',
  'iphone-16-pro',
  'galaxy-s25',
  'rtx-4090-24gb',
];

const RAM_OPTIONS = [6, 8, 12, 16, 18, 24, 32, 36, 48, 64, 128, 192];
const MULTI_GPU_OPTIONS: MultiGpuCount[] = [1, 2, 4];

const CATEGORIES: Array<'all' | DeviceCategory> = [
  'all',
  'desktop-gpu',
  'laptop-gpu',
  'apple-silicon',
  'integrated-gpu',
  'smartphone',
];

export function DevicePicker({
  locale,
  devices,
  selectedSlug,
  selectedDeviceName,
  isPresetActive,
  detectedDeviceName,
  ramGB,
  gpuCount,
  supportsMultiGpu,
  isOpen,
  onToggleOpen,
  dict,
  onSelectDevice,
  onResetToDetected,
  onChangeRam,
  onChangeGpuCount,
}: DevicePickerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | DeviceCategory>('all');
  const [listOpen, setListOpen] = useState(false);

  const copy = dict.devicePicker;
  const uiCopy = getUiEnhancementsCopy(locale).picker;

  const popularDevices = useMemo(() => {
    const map = new Map(devices.map((d) => [d.slug, d]));
    return POPULAR_SLUGS.map((slug) => map.get(slug)).filter(
      (d): d is DeviceSpec => Boolean(d)
    );
  }, [devices]);

  const filteredDevices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return devices
      .filter((d) => {
        if (category !== 'all' && d.category !== category) return false;
        if (!q) return true;
        return (
          d.name.toLowerCase().includes(q) ||
          d.shortName.toLowerCase().includes(q) ||
          d.slug.toLowerCase().includes(q) ||
          d.aliases.some((alias) => alias.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.popularityRank - b.popularityRank)
      .slice(0, 12);
  }, [devices, query, category]);

  const categoryIcon = (cat: DeviceCategory) => {
    if (cat === 'smartphone') return <Smartphone className="h-3.5 w-3.5" />;
    if (cat === 'laptop-gpu' || cat === 'apple-silicon' || cat === 'integrated-gpu')
      return <Laptop className="h-3.5 w-3.5" />;
    return <Monitor className="h-3.5 w-3.5" />;
  };

  return (
    <section
      id="device-picker"
      aria-label="Consumer Device Picker"
      className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Collapsible Toggle Header (Collapsed by default so Local AI results sit right above the fold) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <button
          type="button"
          data-testid="device-picker-toggle"
          aria-expanded={isOpen}
          aria-controls="device-picker-body"
          onClick={onToggleOpen}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <Search className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {copy.title}
              </span>
              {isPresetActive && selectedDeviceName && (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  {selectedDeviceName}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
              {uiCopy.collapsedHint} · RAM {ramGB}GB
              {gpuCount > 1 ? ` · ${gpuCount}x GPU` : ''}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {isPresetActive && !isOpen && (
            <button
              type="button"
              data-testid="reset-to-my-pc-collapsed-btn"
              onClick={onResetToDetected}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>{uiCopy.resetToMyPc}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleOpen}
            aria-expanded={isOpen}
            aria-controls="device-picker-body"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span>{isOpen ? uiCopy.toggleCloseLabel : uiCopy.toggleOpenLabel}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                isOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Expandable Picker Body */}
      {isOpen && (
        <div
          id="device-picker-body"
          data-testid="device-picker-body"
          className="border-t border-slate-100 px-5 pt-4 pb-5 dark:border-slate-800"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex-1">
              <label
                htmlFor="device-search-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                {copy.title}
              </label>
              <div className="relative mt-1.5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="device-search-input"
              data-testid="device-search-input"
              type="text"
              value={query}
              onFocus={() => setListOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setListOpen(true);
              }}
              placeholder={copy.searchPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-400"
            />
          </div>
        </div>

        {/* RAM & Multi-GPU Controls */}
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="system-ram-select"
              className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.customRamLabel}</span>
            </label>
            <select
              id="system-ram-select"
              data-testid="ram-select"
              value={ramGB}
              onChange={(e) => onChangeRam(Number(e.target.value))}
              className="mt-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {RAM_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size} GB
                </option>
              ))}
              {!RAM_OPTIONS.includes(ramGB) && (
                <option value={ramGB}>{ramGB} GB</option>
              )}
            </select>
          </div>

          <div>
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.multiGpuHint}</span>
            </span>
            <div className="mt-1.5 inline-flex rounded-xl border border-slate-300 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
              {MULTI_GPU_OPTIONS.map((cnt) => {
                const disabled = cnt > 1 && !supportsMultiGpu;
                return (
                  <button
                    key={cnt}
                    type="button"
                    disabled={disabled}
                    data-testid={`multigpu-${cnt}x`}
                    onClick={() => onChangeGpuCount(cnt)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      gpuCount === cnt
                        ? 'bg-blue-600 text-white shadow-xs'
                        : disabled
                        ? 'cursor-not-allowed text-slate-300 dark:text-slate-700'
                        : 'text-slate-700 hover:text-blue-600 dark:text-slate-300'
                    }`}
                  >
                    {cnt}x
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setCategory(cat);
              setListOpen(true);
            }}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              category === cat
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            {cat === 'all' ? copy.allCategories : copy.categoryLabels[cat]}
          </button>
        ))}
      </div>

      {/* Search Results Dropdown Panel */}
      {(listOpen || query.trim().length > 0) && (
        <div
          data-testid="device-search-results"
          className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950"
        >
          {filteredDevices.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              {copy.noResults}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {filteredDevices.map((d) => {
                const isSelectedPreset = isPresetActive && d.slug === selectedSlug;
                return (
                  <button
                    key={d.slug}
                    type="button"
                    data-testid={`device-option-${d.slug}`}
                    onClick={() => {
                      if (isSelectedPreset) {
                        onResetToDetected();
                      } else {
                        onSelectDevice(d);
                      }
                      setQuery('');
                      setListOpen(false);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                      isSelectedPreset
                        ? 'border-blue-500 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                        : 'border-transparent bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/40 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-700'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 text-slate-400">
                        {categoryIcon(d.category)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{d.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {d.vramGB}GB · {d.memoryBandwidthGBs} GB/s
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {d.benchmarkScore}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Quick Popular Presets (click active chip again to restore detected PC specs) */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {copy.quickPopularLabel}
        </span>
        {popularDevices.map((d) => {
          const isActivePreset = isPresetActive && d.slug === selectedSlug;
          const isDetectedOwnPc = !isPresetActive && d.slug === selectedSlug;
          return (
            <button
              key={d.slug}
              type="button"
              data-testid={`popular-chip-${d.slug}`}
              aria-pressed={isActivePreset}
              title={isActivePreset ? uiCopy.clickAgainToResetHint : d.name}
              onClick={() => {
                if (isActivePreset) {
                  onResetToDetected();
                } else {
                  onSelectDevice(d);
                }
                setListOpen(false);
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                isActivePreset
                  ? 'border-blue-600 bg-blue-600 text-white shadow-xs hover:bg-blue-700'
                  : isDetectedOwnPc
                  ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <span>{d.shortName}</span>
              {isActivePreset && (
                <X className="h-3 w-3 opacity-90" aria-hidden="true" />
              )}
              {isDetectedOwnPc && (
                <span className="rounded bg-emerald-600/15 px-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  {uiCopy.myPcDetectedTag}
                </span>
              )}
            </button>
          );
        })}

        {isPresetActive && (
          <button
            type="button"
            data-testid="reset-to-my-pc-btn"
            onClick={() => {
              onResetToDetected();
              setListOpen(false);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>
              {uiCopy.resetToMyPc}
              {detectedDeviceName ? ` (${detectedDeviceName})` : ''}
            </span>
          </button>
        )}
      </div>
        </div>
      )}
    </section>
  );
}
