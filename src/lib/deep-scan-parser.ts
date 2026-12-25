/**
 * AISpecLab — Anti-ClickFix Deep Scan Commands & Parser
 *
 * The commands below are SHORT, HUMAN-AUDITABLE, PLAIN-TEXT and 100% READ-ONLY.
 * They never download anything, never execute remote code, never use encoded
 * strings. They only read GPU/RAM info and copy plain text to the clipboard,
 * which the user pastes back into the page for 100% client-side parsing.
 */

import type { DeepScanParseResult, DeviceSpec, HardwareProfile } from '@/types/schema';
import {
  buildProfileFromDevice,
  calculateUsableMemoryGB,
  estimateScoreFromSimilarDevice,
  estimateScoreFromUsableMemory,
  scoreToGrade,
} from './calculator';
import { findKnownGpu, inferVendorFromRenderer, isLikelyIntegratedRenderer, matchDeviceByRenderer } from './hardware-detector';

/* ==========================================================================
   Read-only commands
   ========================================================================== */

/**
 * Windows PowerShell (read-only):
 *  1. nvidia-smi name + total memory (skipped silently when not installed)
 *  2. 64-bit Registry HardwareInformation.qwMemorySize + DriverDesc
 *     (avoids the 32-bit WMI AdapterRAM 4GB overflow bug)
 *  3. Win32_ComputerSystem TotalPhysicalMemory
 *  4. Plain text -> Set-Clipboard
 */
export const WINDOWS_DEEP_SCAN_COMMAND: string = String.raw`$o=@(); try { $o += nvidia-smi --query-gpu=name,memory.total --format=csv,noheader } catch {}; Get-ItemProperty -Path 'HKLM:\SYSTEM\ControlSet001\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0*' -ErrorAction SilentlyContinue | ForEach-Object { $o += "GPU: $($_.DriverDesc) | qwMemorySize: $($_.'HardwareInformation.qwMemorySize')" }; $o += "RAM_BYTES: $((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory)"; $o | Set-Clipboard`;

/** macOS Terminal (read-only). */
export const MACOS_DEEP_SCAN_COMMAND: string =
  'system_profiler SPDisplaysDataType SPHardwareDataType | grep -E "Chip|Chipset Model|VRAM|Memory" | pbcopy';

/* ==========================================================================
   Parsing helpers
   ========================================================================== */

const MAX_INPUT_CHARS = 20_000;
const MAX_LINES = 500;
const GIB = 1024 ** 3;

/** Common installed-RAM sizes used to snap OS-reported totals (which exclude reserved memory). */
const COMMON_RAM_SIZES = [2, 3, 4, 6, 8, 12, 16, 18, 24, 32, 36, 48, 64, 96, 128, 192, 256, 512];

const roundVram = (gb: number): number => (gb >= 1 ? Math.round(gb) : Math.round(gb * 10) / 10);

function snapRamGB(gb: number): number {
  if (!Number.isFinite(gb) || gb <= 0) return 0;
  const target = gb * 0.97;
  const snapped = COMMON_RAM_SIZES.find((size) => size >= target);
  return snapped ?? Math.round(gb);
}

function unitToGB(value: number, unit: string): number {
  const u = unit.toLowerCase();
  if (u.startsWith('t')) return value * 1024;
  if (u.startsWith('g')) return value;
  if (u.startsWith('m')) return value / 1024;
  if (u.startsWith('k')) return value / (1024 * 1024);
  return value / GIB; // bytes
}

/**
 * Decodes a registry qwMemorySize value. Accepts:
 *  - decimal QWORD: "8589934592"
 *  - hex: "0x200000000"
 *  - REG_BINARY rendered as bytes (little-endian): "0 0 0 0 2 0 0 0"
 */
function parseQwMemoryBytes(value: string): number | null {
  const v = value.trim();
  if (!v) return null;
  if (/^0x[0-9a-f]+$/i.test(v)) {
    const n = Number.parseInt(v.slice(2), 16);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  if (/^\d+$/.test(v)) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const bytes = v.split(/[\s,]+/).filter(Boolean);
  if (bytes.length >= 4 && bytes.length <= 8 && bytes.every((b) => /^\d{1,3}$/.test(b) && Number(b) <= 255)) {
    let n = 0;
    for (let i = bytes.length - 1; i >= 0; i--) n = n * 256 + Number(bytes[i]);
    return n > 0 ? n : null;
  }
  return null;
}

function cleanGpuName(name: string): string {
  return name
    .replace(/\s+/g, ' ')
    .replace(/^["']|["']$/g, '')
    .trim();
}

interface GpuCandidate {
  name: string;
  vramGB: number | null;
  source: 'nvidia-smi' | 'registry' | 'macos' | 'generic';
  integrated: boolean;
}

function addCandidate(list: GpuCandidate[], candidate: GpuCandidate): void {
  const name = cleanGpuName(candidate.name);
  if (!name || /^(null|none|n\/a)$/i.test(name)) return;
  const key = name.toLowerCase();
  const existing = list.find((c) => c.name.toLowerCase() === key);
  if (existing) {
    // Merge: keep the highest credible VRAM reading; nvidia-smi is most authoritative.
    if (candidate.vramGB !== null && (existing.vramGB === null || candidate.vramGB > existing.vramGB)) {
      existing.vramGB = candidate.vramGB;
    }
    if (candidate.source === 'nvidia-smi') existing.source = 'nvidia-smi';
    return;
  }
  list.push({ ...candidate, name, integrated: candidate.integrated || isLikelyIntegratedRenderer(name) });
}

const SOURCE_PRIORITY: Record<GpuCandidate['source'], number> = {
  'nvidia-smi': 3,
  registry: 2,
  macos: 2,
  generic: 1,
};

function pickPrimaryGpu(list: GpuCandidate[]): GpuCandidate | null {
  if (list.length === 0) return null;
  return [...list].sort((a, b) => {
    if (a.integrated !== b.integrated) return a.integrated ? 1 : -1; // discrete first
    const va = a.vramGB ?? -1;
    const vb = b.vramGB ?? -1;
    if (va !== vb) return vb - va; // highest VRAM first
    return SOURCE_PRIORITY[b.source] - SOURCE_PRIORITY[a.source];
  })[0];
}

/* ==========================================================================
   Public parser
   ========================================================================== */

export function parseDeepScanText(rawText: string, devices: DeviceSpec[]): DeepScanParseResult {
  const warnings: string[] = [];
  const empty: DeepScanParseResult = {
    success: false,
    gpuName: null,
    vramGB: null,
    ramGB: null,
    platform: 'unknown',
    matchedDeviceSlug: null,
    used64BitRegistry: false,
    warnings,
    rawLinesParsed: 0,
  };

  try {
    if (typeof rawText !== 'string' || rawText.trim().length === 0) {
      warnings.push('Pasted text is empty.');
      return empty;
    }
    let text = rawText;
    if (text.length > MAX_INPUT_CHARS) {
      text = text.slice(0, MAX_INPUT_CHARS);
      warnings.push('Pasted text was very long and has been truncated.');
    }

    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .slice(0, MAX_LINES);

    const gpus: GpuCandidate[] = [];
    let used64BitRegistry = false;
    let ramGB: number | null = null;
    let sawWindows = false;
    let sawMac = false;
    let sawNvidiaSmi = false;
    let appleSilicon = false;
    let pendingDriverDesc: string | null = null;
    let lastMacGpu: GpuCandidate | null = null;

    const setRam = (gb: number): void => {
      const snapped = snapRamGB(gb);
      if (snapped > 0 && snapped <= 4096) ramGB = snapped;
    };

    const handleRegistry = (desc: string | null, rawValue: string): void => {
      sawWindows = true;
      const bytes = parseQwMemoryBytes(rawValue);
      const vram = bytes !== null ? roundVram(bytes / GIB) : null;
      if (vram !== null && vram > 0) used64BitRegistry = true;
      if (desc) addCandidate(gpus, { name: desc, vramGB: vram && vram > 0 ? vram : null, source: 'registry', integrated: false });
    };

    for (const line of lines) {
      // ---- Combined registry line: "GPU: <DriverDesc> | qwMemorySize: <bytes>" ----
      if (/qwMemorySize/i.test(line) && line.includes('|')) {
        let desc: string | null = null;
        let value = '';
        for (const seg of line.split('|')) {
          const g = /^\s*(?:GPU|DriverDesc)\s*[:=]\s*(.*)$/i.exec(seg);
          if (g) desc = g[1].trim() || null;
          const q = /qwMemorySize\s*[:=]\s*(.*)$/i.exec(seg);
          if (q) value = q[1];
        }
        handleRegistry(desc, value);
        continue;
      }

      // ---- Raw Get-ItemProperty list output (separate lines) ----
      const driverDesc = /^DriverDesc\s*[:=]\s*(.+)$/i.exec(line);
      if (driverDesc) {
        pendingDriverDesc = driverDesc[1].trim();
        sawWindows = true;
        addCandidate(gpus, { name: pendingDriverDesc, vramGB: null, source: 'registry', integrated: false });
        continue;
      }
      const qw = /(?:HardwareInformation\.)?qwMemorySize\s*[:=]\s*(.*)$/i.exec(line);
      if (qw) {
        handleRegistry(pendingDriverDesc, qw[1]);
        continue;
      }

      // ---- RAM (Windows) ----
      const ramBytes = /(?:RAM_BYTES|TotalPhysicalMemory)\s*[:=]?\s*(\d{8,})/i.exec(line);
      if (ramBytes) {
        sawWindows = sawWindows || /RAM_BYTES|TotalPhysicalMemory/i.test(line);
        setRam(Number(ramBytes[1]) / GIB);
        continue;
      }

      // ---- nvidia-smi CSV: "NVIDIA GeForce RTX 4060 Laptop GPU, 8188 MiB" ----
      const smi = /^(.+?),\s*(\d+(?:\.\d+)?)\s*(MiB|MB|GiB|GB)\s*$/i.exec(line);
      if (smi && !/^memory\.total|^name\s*,/i.test(line)) {
        sawNvidiaSmi = true;
        const vram = roundVram(unitToGB(Number(smi[2]), smi[3]));
        addCandidate(gpus, { name: smi[1], vramGB: vram > 0 ? vram : null, source: 'nvidia-smi', integrated: false });
        continue;
      }

      // ---- macOS system_profiler ----
      const chipset = /^Chipset Model\s*:\s*(.+)$/i.exec(line);
      if (chipset) {
        sawMac = true;
        const name = chipset[1].trim();
        if (/^apple\s+m\d/i.test(name)) appleSilicon = true;
        addCandidate(gpus, { name, vramGB: null, source: 'macos', integrated: false });
        lastMacGpu = gpus.find((g) => g.name.toLowerCase() === cleanGpuName(name).toLowerCase()) ?? null;
        continue;
      }
      const chip = /^Chip\s*:\s*(.+)$/i.exec(line);
      if (chip) {
        sawMac = true;
        const name = chip[1].trim();
        if (/^apple\s+m\d/i.test(name)) appleSilicon = true;
        addCandidate(gpus, { name, vramGB: null, source: 'macos', integrated: false });
        if (!lastMacGpu) lastMacGpu = gpus.find((g) => g.name.toLowerCase() === cleanGpuName(name).toLowerCase()) ?? null;
        continue;
      }
      const macVram = /^VRAM\s*\([^)]*\)\s*:\s*(\d+(?:\.\d+)?)\s*(MB|GB|TB)/i.exec(line);
      if (macVram) {
        sawMac = true;
        const vram = roundVram(unitToGB(Number(macVram[1]), macVram[2]));
        if (lastMacGpu && vram > 0 && (lastMacGpu.vramGB === null || vram > lastMacGpu.vramGB)) lastMacGpu.vramGB = vram;
        continue;
      }

      // ---- Generic "GPU: name" ----
      const genericGpu = /^(?:GPU|Graphics|Video Card)\s*[:=]\s*(.+)$/i.exec(line);
      if (genericGpu) {
        addCandidate(gpus, { name: genericGpu[1], vramGB: null, source: 'generic', integrated: false });
        continue;
      }

      // ---- Generic RAM: "Memory: 16 GB", "RAM: 32 GB", "32GB RAM" ----
      const memLine = /^(?:Memory|RAM|System Memory|Installed RAM)\s*[:=]\s*(\d+(?:\.\d+)?)\s*(TB|GB|MB)\b/i.exec(line);
      if (memLine) {
        setRam(unitToGB(Number(memLine[1]), memLine[2]));
        continue;
      }
      const memInline = /(\d+(?:\.\d+)?)\s*(TB|GB)\s*(?:of\s+)?RAM\b/i.exec(line);
      if (memInline) {
        setRam(unitToGB(Number(memInline[1]), memInline[2]));
        continue;
      }
    }

    const primary = pickPrimaryGpu(gpus);
    let gpuName: string | null = primary?.name ?? null;
    let vramGB: number | null = primary?.vramGB ?? null;

    // Apple Silicon: GPU uses the unified memory pool.
    if (appleSilicon) {
      const chipCandidate = gpus.find((g) => /^apple\s+m\d/i.test(g.name));
      if (chipCandidate) gpuName = chipCandidate.name;
      vramGB = ramGB;
    }

    const platform: DeepScanParseResult['platform'] = sawWindows
      ? 'windows'
      : sawMac
        ? 'macos'
        : sawNvidiaSmi
          ? 'linux'
          : 'unknown';

    if (primary && gpus.length > 1 && gpus.some((g) => g.integrated) && !primary.integrated) {
      warnings.push('Multiple GPUs found — using the discrete GPU with the most VRAM.');
    }
    if (primary?.integrated && !appleSilicon) {
      warnings.push('Only integrated graphics were found; AI models will share system RAM.');
    }
    if (!gpuName) warnings.push('No GPU name could be found in the pasted text.');
    if (vramGB === null && gpuName && !primary?.integrated) warnings.push('GPU memory size could not be read.');
    if (ramGB === null) warnings.push('System RAM size could not be read.');
    if (platform === 'windows' && !used64BitRegistry && !sawNvidiaSmi) {
      warnings.push('64-bit registry VRAM value was not found.');
    }

    // Some names cover several memory sizes ("RTX 4060 Ti", "Apple M4"): prefer the measured one.
    const matched = gpuName
      ? ((vramGB !== null ? matchDeviceByRenderer(`${gpuName} ${vramGB}GB`, devices) : null) ??
        matchDeviceByRenderer(gpuName, devices))
      : null;

    return {
      success: gpuName !== null || vramGB !== null || ramGB !== null,
      gpuName,
      vramGB,
      ramGB,
      platform,
      matchedDeviceSlug: matched?.slug ?? null,
      used64BitRegistry,
      warnings,
      rawLinesParsed: lines.length,
    };
  } catch {
    warnings.push('The pasted text could not be parsed.');
    return empty;
  }
}

/* ==========================================================================
   Apply parsed result onto an existing profile
   ========================================================================== */

export function applyDeepScanToProfile(
  current: HardwareProfile,
  parsed: DeepScanParseResult,
  devices: DeviceSpec[],
): HardwareProfile {
  try {
    if (!parsed || !parsed.success) return current;

    const catalog = Array.isArray(devices) ? devices : [];
    const device = parsed.matchedDeviceSlug ? catalog.find((d) => d.slug === parsed.matchedDeviceSlug) ?? null : null;
    const isWindows = parsed.platform === 'windows';

    if (device) {
      const sharesPool = device.memoryType === 'unified-memory' || device.memoryType === 'mobile-ram';
      const ramGB = parsed.ramGB ?? (sharesPool ? device.defaultRamGB : current.ramGB || device.defaultRamGB);
      const profile = buildProfileFromDevice(device, {
        ramGB,
        gpuCount: current.gpuCount,
        source: 'deep-scan-paste',
        rawGpuName: parsed.gpuName ?? device.name,
        isMobileDevice: current.isMobileDevice || device.category === 'smartphone',
        isWindowsIntegratedSuspect: false,
        isAmdOrIntelWindows: isWindows && (device.vendor === 'amd' || device.vendor === 'intel'),
        webgpuSupported: current.webgpuSupported,
        benchmarkScore: current.deviceSlug === device.slug ? current.benchmarkScore : device.benchmarkScore,
        benchmarkRan: current.deviceSlug === device.slug ? current.benchmarkRan : false,
        benchmarkDurationMs: current.deviceSlug === device.slug ? current.benchmarkDurationMs : null,
        cpuCores: current.cpuCores,
      });
      // Trust the measured VRAM for discrete GPUs (e.g. OEM variants with different memory).
      if (device.memoryType === 'dedicated-vram' && parsed.vramGB !== null && parsed.vramGB > 0) {
        profile.vramGB = parsed.vramGB;
      }
      return profile;
    }

    // Unlisted hardware: update the current profile with the measured values.
    const gpuName = parsed.gpuName ?? current.gpuName;
    const ramGB = parsed.ramGB ?? current.ramGB;
    const integrated = parsed.gpuName ? isLikelyIntegratedRenderer(parsed.gpuName) : current.architecture === 'integrated';
    const vendor = parsed.gpuName ? inferVendorFromRenderer(parsed.gpuName) : current.vendor;
    const known = parsed.gpuName ? findKnownGpu(parsed.gpuName) : null;
    const isAppleChip = parsed.platform === 'macos' && /^apple\s+m\d/i.test(gpuName);

    let next: HardwareProfile = {
      ...current,
      detectionSource: 'deep-scan-paste',
      rawGpuName: parsed.gpuName ?? current.rawGpuName,
      matchedDevice: null,
      deviceSlug: null,
      gpuName,
      vendor,
      ramGB,
      isWindowsIntegratedSuspect: false,
      isAmdOrIntelWindows: isWindows ? vendor === 'amd' || vendor === 'intel' : current.isAmdOrIntelWindows,
    };

    if (isAppleChip) {
      next = {
        ...next,
        vendor: 'apple',
        category: 'apple-silicon',
        architecture: 'apple-unified',
        memoryType: 'unified-memory',
        vramGB: ramGB,
        gpuCount: 1,
        memoryBandwidthGBs:
          known?.bandwidthGBs ?? (current.category === 'apple-silicon' ? current.memoryBandwidthGBs : 100),
        fp16Tflops: known?.fp16Tflops ?? (current.category === 'apple-silicon' ? current.fp16Tflops : 4),
      };
    } else if (integrated) {
      const shared = calculateUsableMemoryGB({
        memoryType: 'unified-memory',
        architecture: 'integrated',
        vramGB: 0,
        ramGB,
        gpuCount: 1,
      }).usableMemoryGB;
      next = {
        ...next,
        category: 'integrated-gpu',
        architecture: 'integrated',
        memoryType: 'unified-memory',
        vramGB: shared,
        gpuCount: 1,
        memoryBandwidthGBs: known?.bandwidthGBs ?? current.memoryBandwidthGBs,
        fp16Tflops: known?.fp16Tflops ?? current.fp16Tflops,
      };
    } else if (parsed.vramGB !== null && parsed.vramGB > 0) {
      const architecture =
        vendor === 'nvidia' ? 'cuda' : vendor === 'amd' ? 'rocm' : vendor === 'intel' ? 'intel-arc' : current.architecture;
      const wasDiscrete = current.memoryType === 'dedicated-vram' && current.architecture !== 'integrated';
      next = {
        ...next,
        category:
          known?.kind === 'laptop' || current.category === 'laptop-gpu' || /laptop|mobile|max-q/i.test(gpuName)
            ? 'laptop-gpu'
            : 'desktop-gpu',
        architecture,
        memoryType: 'dedicated-vram',
        vramGB: parsed.vramGB,
        memoryBandwidthGBs: known?.bandwidthGBs ?? (wasDiscrete ? current.memoryBandwidthGBs : 272),
        fp16Tflops: known?.fp16Tflops ?? (wasDiscrete ? current.fp16Tflops : 15),
      };
    }

    const usable = calculateUsableMemoryGB(next).usableMemoryGB;
    const heuristic = estimateScoreFromSimilarDevice(next, catalog) ?? estimateScoreFromUsableMemory(usable);
    const score = next.benchmarkRan ? Math.round(current.benchmarkScore * 0.4 + heuristic * 0.6) : heuristic;
    return { ...next, benchmarkScore: score, grade: scoreToGrade(score) };
  } catch {
    return current;
  }
}
