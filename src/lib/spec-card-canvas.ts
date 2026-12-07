/**
 * AIFitCheck — Pure Vector Spec Card Renderer (1200 × 630 PNG)
 *
 * Draws 100% vector shapes & text on an HTML5 2D canvas. ZERO external images,
 * fonts or network requests -> the canvas is never CORS-tainted, so
 * `canvas.toDataURL('image/png')` can never throw a SecurityError.
 */

import type { AiGrade, SpecCardPayload } from '@/types/schema';
import { SITE_URL } from './site-config';

const WIDTH = 1200;
const HEIGHT = 630;
const PAD = 64;

/** CJK-safe system font stack (EN / KO / JA / ES) — no web font downloads. */
const FONT_STACK = 'Inter, "Apple SD Gothic Neo", "Malgun Gothic", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';

const COLORS = {
  bgTop: '#0B1220',
  bgMid: '#0F172A',
  bgBottom: '#1E293B',
  grid: 'rgba(148, 163, 184, 0.07)',
  trustBlue: '#2563EB',
  trustBlueSoft: 'rgba(37, 99, 235, 0.18)',
  text: '#F8FAFC',
  textMuted: '#CBD5E1',
  textDim: '#94A3B8',
  accentLabel: '#93C5FD',
  track: 'rgba(148, 163, 184, 0.18)',
  divider: 'rgba(148, 163, 184, 0.22)',
  green: '#10B981',
  greenSoft: 'rgba(16, 185, 129, 0.16)',
} as const;

type Ctx = CanvasRenderingContext2D;

const font = (weight: number, size: number): string => `${weight} ${size}px ${FONT_STACK}`;

export function gradeColor(grade: AiGrade): string {
  switch (grade) {
    case 'S':
    case 'A':
      return '#10B981';
    case 'B':
      return '#2563EB';
    case 'C':
    case 'D':
      return '#F59E0B';
    default:
      return '#EF4444';
  }
}

/* ==========================================================================
   Drawing primitives
   ========================================================================== */

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

/** Grapheme-ish safe truncation with ellipsis (Array.from keeps surrogate pairs intact). */
function truncateToWidth(ctx: Ctx, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = `${chars.slice(0, mid).join('').trimEnd()}…`;
    if (ctx.measureText(candidate).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? `${chars.slice(0, lo).join('').trimEnd()}…` : '…';
}

/** Wraps on spaces (Latin) or per character (CJK) and truncates the final line. */
function wrapText(ctx: Ctx, text: string, maxWidth: number, maxLines: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (ctx.measureText(clean).width <= maxWidth) return [clean];

  const tokens = clean.includes(' ') ? clean.split(' ').map((t, i, arr) => (i < arr.length - 1 ? `${t} ` : t)) : Array.from(clean);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = current + token;
    if (ctx.measureText(next.trimEnd()).width <= maxWidth || current === '') {
      current = next;
      continue;
    }
    lines.push(current.trimEnd());
    current = token;
    if (lines.length === maxLines - 1) {
      current = tokens.slice(i).join('');
      break;
    }
  }
  if (current) lines.push(current.trimEnd());

  return lines.slice(0, maxLines).map((line) => truncateToWidth(ctx, line, maxWidth));
}

function drawPill(
  ctx: Ctx,
  x: number,
  y: number,
  text: string,
  opts: { fill: string; stroke?: string; color: string; size?: number; weight?: number; maxWidth?: number; padX?: number },
): number {
  const size = opts.size ?? 22;
  const padX = opts.padX ?? 18;
  const h = Math.round(size * 1.9);
  ctx.font = font(opts.weight ?? 600, size);
  const label = opts.maxWidth ? truncateToWidth(ctx, text, opts.maxWidth - padX * 2) : text;
  const w = Math.ceil(ctx.measureText(label).width + padX * 2);

  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = opts.fill;
  ctx.fill();
  if (opts.stroke) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = opts.stroke;
    ctx.stroke();
  }
  ctx.fillStyle = opts.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX, y + h / 2 + 1);
  return w;
}

function drawShield(ctx: Ctx, x: number, y: number, size: number): void {
  const w = size;
  const h = size * 1.15;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w, y + h * 0.18);
  ctx.lineTo(x + w, y + h * 0.5);
  ctx.bezierCurveTo(x + w, y + h * 0.78, x + w * 0.72, y + h * 0.92, x + w / 2, y + h);
  ctx.bezierCurveTo(x + w * 0.28, y + h * 0.92, x, y + h * 0.78, x, y + h * 0.5);
  ctx.lineTo(x, y + h * 0.18);
  ctx.closePath();
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#3B82F6');
  grad.addColorStop(1, COLORS.trustBlue);
  ctx.fillStyle = grad;
  ctx.fill();

  // Check mark
  ctx.beginPath();
  ctx.moveTo(x + w * 0.28, y + h * 0.52);
  ctx.lineTo(x + w * 0.45, y + h * 0.68);
  ctx.lineTo(x + w * 0.74, y + h * 0.36);
  ctx.lineWidth = Math.max(2, size * 0.1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.restore();
}

function drawLock(ctx: Ctx, x: number, y: number, size: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.12);
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size * 0.42, size * 0.26, Math.PI, 0);
  ctx.stroke();
  roundRectPath(ctx, x + size * 0.14, y + size * 0.42, size * 0.72, size * 0.52, size * 0.1);
  ctx.fill();
  ctx.restore();
}

function drawBackground(ctx: Ctx): void {
  const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  bg.addColorStop(0, COLORS.bgTop);
  bg.addColorStop(0.55, COLORS.bgMid);
  bg.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle grid accent
  ctx.save();
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= WIDTH; x += 40) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, HEIGHT);
  }
  for (let y = 0; y <= HEIGHT; y += 40) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(WIDTH, y + 0.5);
  }
  ctx.stroke();
  ctx.restore();

  // Soft blue glow behind the gauge
  const glow = ctx.createRadialGradient(950, 280, 20, 950, 280, 420);
  glow.addColorStop(0, 'rgba(37, 99, 235, 0.28)');
  glow.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Top accent bar
  const bar = ctx.createLinearGradient(0, 0, WIDTH, 0);
  bar.addColorStop(0, COLORS.trustBlue);
  bar.addColorStop(1, '#10B981');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, WIDTH, 6);
}

function drawGauge(ctx: Ctx, cx: number, cy: number, r: number, score: number, grade: AiGrade, scoreLabel: string): void {
  const s = Math.max(0, Math.min(100, Math.round(Number.isFinite(score) ? score : 0)));
  const color = gradeColor(grade);
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 22;

  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + sweep);
  ctx.strokeStyle = COLORS.track;
  ctx.stroke();

  if (s > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + sweep * (s / 100));
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = font(800, 92);
  ctx.fillText(String(s), cx, cy + 24);

  ctx.font = font(600, 22);
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(truncateToWidth(ctx, scoreLabel, r * 1.5), cx, cy + 64);
}

function formatGb(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '—';
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function siteHost(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

/* ==========================================================================
   Public API
   ========================================================================== */

function renderCard(payload: SpecCardPayload): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const labels = payload.labels;
  drawBackground(ctx);

  /* ---- Header: shield + title ---- */
  drawShield(ctx, PAD, 44, 44);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.text;
  ctx.font = font(700, 30);
  ctx.fillText(truncateToWidth(ctx, labels.title, 620), PAD + 64, 70);

  /* ---- Left column ---- */
  const leftWidth = 660;
  let y = 150;

  ctx.textBaseline = 'alphabetic';
  ctx.font = font(800, 50);
  ctx.fillStyle = COLORS.text;
  const nameLines = wrapText(ctx, payload.deviceName || '—', leftWidth, 2);
  for (const line of nameLines) {
    y += 56;
    ctx.fillText(line, PAD, y);
  }

  // Specs: "VRAM / RAM   2× 24 GB / 64 GB"
  y += 46;
  ctx.font = font(600, 22);
  ctx.fillStyle = COLORS.accentLabel;
  const specLabel = truncateToWidth(ctx, labels.vramRamLabel, 260);
  ctx.fillText(specLabel, PAD, y);
  const specLabelW = ctx.measureText(specLabel).width;
  ctx.font = font(700, 26);
  ctx.fillStyle = COLORS.textMuted;
  const gpuPrefix = payload.gpuCount > 1 ? `${payload.gpuCount}× ` : '';
  ctx.fillText(
    truncateToWidth(ctx, `${gpuPrefix}${formatGb(payload.vramGB)} GB / ${formatGb(payload.ramGB)} GB`, leftWidth - specLabelW - 16),
    PAD + specLabelW + 16,
    y,
  );

  // Divider
  y += 32;
  ctx.fillStyle = COLORS.divider;
  ctx.fillRect(PAD, y, leftWidth, 1.5);

  // Top match
  y += 44;
  ctx.font = font(700, 20);
  ctx.fillStyle = COLORS.accentLabel;
  ctx.fillText(truncateToWidth(ctx, labels.topMatchLabel.toUpperCase(), leftWidth), PAD, y);

  y += 48;
  ctx.font = font(800, 38);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(truncateToWidth(ctx, payload.topModelName || '—', leftWidth), PAD, y);

  // Pills: Cloud equivalence + speed
  y += 20;
  let px = PAD;
  if (payload.topModelCloudEquiv) {
    px +=
      drawPill(ctx, px, y, payload.topModelCloudEquiv, {
        fill: COLORS.trustBlueSoft,
        stroke: 'rgba(59, 130, 246, 0.55)',
        color: '#BFDBFE',
        size: 20,
        maxWidth: 400,
      }) + 12;
  }
  if (payload.topSpeedLabel) {
    drawPill(ctx, px, y, payload.topSpeedLabel, {
      fill: COLORS.greenSoft,
      stroke: 'rgba(16, 185, 129, 0.55)',
      color: '#A7F3D0',
      size: 20,
      maxWidth: Math.max(120, PAD + leftWidth - px),
    });
  }

  /* ---- Right column: score gauge + grade pill ---- */
  const gaugeX = 950;
  const gaugeY = 270;
  drawGauge(ctx, gaugeX, gaugeY, 138, payload.score, payload.grade, labels.scoreLabel);

  const gColor = gradeColor(payload.grade);
  ctx.font = font(800, 30);
  const gradeText = `${labels.gradeLabel} ${payload.grade}`;
  const gradeTextFit = truncateToWidth(ctx, gradeText, 300);
  const gradeW = ctx.measureText(gradeTextFit).width + 48;
  const gradeH = 56;
  const gradeY = gaugeY + 150;
  roundRectPath(ctx, gaugeX - gradeW / 2, gradeY, gradeW, gradeH, gradeH / 2);
  ctx.fillStyle = gColor;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(gradeTextFit, gaugeX, gradeY + gradeH / 2 + 1);

  /* ---- Footer: privacy badge + watermark ---- */
  const footerY = HEIGHT - 84;
  ctx.fillStyle = COLORS.divider;
  ctx.fillRect(PAD, footerY - 20, WIDTH - PAD * 2, 1);

  ctx.font = font(600, 20);
  const badgeText = truncateToWidth(ctx, labels.privacyBadge, 520);
  const badgeW = ctx.measureText(badgeText).width + 72;
  roundRectPath(ctx, PAD, footerY, badgeW, 44, 22);
  ctx.fillStyle = COLORS.greenSoft;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
  ctx.stroke();
  drawLock(ctx, PAD + 18, footerY + 11, 22, COLORS.green);
  ctx.fillStyle = '#A7F3D0';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, PAD + 52, footerY + 23);

  const host = siteHost(payload.siteUrl || SITE_URL);
  ctx.textAlign = 'right';
  ctx.font = font(600, 20);
  ctx.fillStyle = COLORS.textDim;
  const watermark = `${labels.watermarkPrefix ? `${labels.watermarkPrefix} ` : ''}${host}`;
  ctx.fillText(truncateToWidth(ctx, watermark, WIDTH - PAD * 2 - badgeW - 40), WIDTH - PAD, footerY + 23);

  return canvas;
}

/** Returns a `data:image/png;base64,…` URL, or `''` when canvas is unavailable. */
export function generateSpecCardDataUrl(payload: SpecCardPayload): string {
  try {
    const canvas = renderCard(payload);
    if (!canvas) return '';
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'device';
}

/** Triggers a client-side PNG download. Returns `false` safely when canvas/DOM is unavailable. */
export function downloadSpecCardPng(payload: SpecCardPayload, filename?: string): boolean {
  try {
    if (typeof document === 'undefined' || !document.body) return false;
    const dataUrl = generateSpecCardDataUrl(payload);
    if (!dataUrl || !dataUrl.startsWith('data:image/png')) return false;

    const name = filename && filename.trim() ? filename.trim() : `aifitcheck-${slugify(payload.deviceName)}.png`;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = name.toLowerCase().endsWith('.png') ? name : `${name}.png`;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
}
