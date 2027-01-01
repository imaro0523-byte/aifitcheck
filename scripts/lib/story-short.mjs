/**
 * Rules for story Shorts (network-free, KO & EN). See SHORTS_VIRAL_FORMULA.md for the evidence behind them.
 *
 * A story Short tells one incident, not a spec sheet: a fixed two-line headline, a real object on
 * screen from the first frame, a new shot every couple of seconds, and no mid-video channel promotion.
 * Conversion links live strictly outside the video canvas (description + pinned comment).
 */
import { unsupportedNumbers, numberValues } from './news-grounding.mjs';

export const PHOTO_TOPICS = {
  'rtx-5090': 'RTX 5090 graphics card', 'rtx-card': 'a GeForce RTX graphics card', 'gpu-board': 'bare GPU board or chip',
  'gpu-memory': 'memory chips', ram: 'RAM sticks', ssd: 'SSD storage drive', 'mac-mini': 'Mac mini', macbook: 'MacBook', 'mac-studio': 'Mac Studio',
  phone: 'Android phone', 'broken-phone': 'phone with a cracked screen', 'phone-inside': 'opened phone, bare mainboard',
  iphone: 'iPhone', galaxy: 'Samsung Galaxy phone', 'data-center': 'server racks', 'computer-shop': 'computer parts shop',
  'desktop-pc': 'open gaming PC', 'laptop-code': 'code on a screen', terminal: 'command line on a screen',
  'usb-cable': 'cables and adapters', 'raspberry-pi': 'Raspberry Pi board', 'nvidia-hq': 'NVIDIA booth or event hall', 'jensen-huang': 'Jensen Huang', 'sam-altman': 'Sam Altman',
  'dario-amodei': 'Dario Amodei', 'apple-store': 'Apple Store', 'google-office': 'Google office',
  dollar: 'US dollar notes', 'power-meter': 'electricity meter', wafer: 'silicon wafer', 'chip-factory': 'chip factory',
  'old-pc': 'old retro desktop PC', 'gaming-laptop': 'gaming laptop', 'server-gpu': 'AI server rack',
  'hard-drive': 'hard disk drive', 'power-socket': 'power plug, wall socket or circuit breaker',
  'chip-die': 'bare processor chip close-up', robot: 'humanoid robot or robotic arm', 'smart-glasses': 'smart glasses', 'game-console': 'game console or handheld',
  'cooling-fan': 'cooler or heatsink', soldering: 'soldering iron and circuit board repair',
  warehouse: 'warehouse pallets and electronics boxes', headset: 'headphones or gaming headset',
};

export const LIMITS = { headline: 14, say: 24, minShots: 11, maxShots: 22, minLetters: 130, maxLetters: 250 };

export const LIMITS_BY_LANG = {
  ko: { ...LIMITS, titleMax: 40, bigMax: 9, stampMax: 4 },
  en: { headline: 24, say: 54, minShots: 11, maxShots: 22, minLetters: 240, maxLetters: 560, titleMax: 72, bigMax: 12, stampMax: 10 },
};

const PROMO_KO = /프로필|링크|구독|좋아요|댓글로 남|댓글에 남|관련 ?영상|aispeclab|팩트 ?체크|총정리/i;
const PROMO_EN = /\b(link in bio|subscribe|hit like|comment below|aispeclab|fact[- ]?check|check our profile)\b/i;
const LIST_TITLE_KO = /추천|총정리|가이드|\d+가지|비교 정리|등급/;
const LIST_TITLE_EN = /\b(buying guide|top \d+|best \d+|tier list|ranked|full guide)\b/i;

/** Abbreviations the writer sometimes spells out the way they sound. The voice has its own readings (render_shorts.py). */
const SPELLED_OUT = {
  지티엑스: 'GTX', 알티엑스: 'RTX', 디엘에스에스: 'DLSS', 유에스비: 'USB', 지피유: 'GPU', 씨피유: 'CPU', 시피유: 'CPU', 엔피유: 'NPU',
  에스에스디: 'SSD', 에이치디디: 'HDD', 브이램: 'VRAM', 에이치비엠: 'HBM', 에이치디엠아이: 'HDMI', 피씨아이이: 'PCIe', 엔브이엠이: 'NVMe',
  에이엠디: 'AMD', 티에스엠씨: 'TSMC', 엘엘엠: 'LLM', 지피티: 'GPT', 에이아이: 'AI',
};
const SPELLED_RE = new RegExp(Object.keys(SPELLED_OUT).join('|'), 'g');
export const screenText = (text) => String(text).replace(SPELLED_RE, (w) => SPELLED_OUT[w]);

/** The same Korean story with every on-screen text in the usual spelling: "유에스비 툴" -> "USB 툴". */
export function withScreenText(story) {
  const fix = (v) => (typeof v === 'string' ? screenText(v) : v);
  const shot = (s) => ({
    ...s, say: fix(s.say), big: fix(s.big), stamp: fix(s.stamp), card: fix(s.card),
    ...(Array.isArray(s.bars) && { bars: s.bars.map((b) => ({ ...b, label: fix(b.label) })) }),
  });
  return {
    ...story, title: fix(story.title), description: fix(story.description), comment: fix(story.comment),
    ...(Array.isArray(story.headline) && { headline: story.headline.map(fix) }),
    ...(Array.isArray(story.beats) && { beats: story.beats.map((b) => ({ ...b, shots: (b.shots || []).map(shot) })) }),
  };
}

const PEOPLE = new Set(['jensen-huang', 'sam-altman', 'dario-amodei']);

const letters = (t) => (String(t).match(/[\p{L}\p{N}]/gu) || []).length;
export const shotsOf = (story) => (story?.beats || []).flatMap((b) => b.shots || []);

/** A derived figure is allowed only when both inputs are in the source and the sum is right. */
function derivedNumbers(story, known) {
  const good = [];
  const bad = [];
  for (const d of story.derived || []) {
    const [a, b] = d.from || [];
    const value = d.op === '+' ? a + b : d.op === '*' ? a * b : d.op === '-' ? a - b : NaN;
    if (known.has(a) && known.has(b) && value === d.value) good.push(value);
    else bad.push(`derived ${d.value} does not follow from the source`);
  }
  return { good, bad };
}

/** Topics with enough usable photos in the library index to fill a few shots. */
export const topicsWithPhotos = (index, min = 3) =>
  Object.fromEntries(Object.entries(PHOTO_TOPICS).filter(([k]) => (index[k] || []).filter((p) => !p.skip).length >= min));

/** Picks the most relevant AISpecLab conversion page for a story Short with UTM attribution. */
export function resolveStorySiteUrl(story, { lang = 'ko', site = 'https://aispeclab.com', source = 'youtube' } = {}) {
  const base = site.replace(/\/+$/, '');
  const locale = lang === 'en' ? 'en' : 'ko';
  const hay = [
    story?.slug,
    story?.title,
    ...(story?.headline || []),
    ...shotsOf(story).map((s) => `${s.photo || ''} ${s.say || ''}`),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  let subpath = `/${locale}/`;
  if (/rtx[- ]?5090/.test(hay)) subpath = `/${locale}/device/rtx-5090-32gb/`;
  else if (/rtx[- ]?5080/.test(hay)) subpath = `/${locale}/device/rtx-5080-16gb/`;
  else if (/rtx[- ]?4090/.test(hay)) subpath = `/${locale}/device/rtx-4090-24gb/`;
  else if (/rtx[- ]?4060/.test(hay)) subpath = `/${locale}/rtx/`;
  else if (/rtx[- ]?3090/.test(hay)) subpath = `/${locale}/device/rtx-3090-24gb/`;
  else if (/rtx[- ]?3060/.test(hay)) subpath = `/${locale}/device/rtx-3060-12gb/`;
  else if (/rtx-card|gpu-board|gpu-memory|gtx|rtx|geforce|vram/.test(hay)) subpath = `/${locale}/rtx/`;
  else if (/mac[- ]?mini|mac[- ]?studio|macbook/.test(hay)) subpath = `/${locale}/mac/`;
  else if (/iphone/.test(hay)) subpath = `/${locale}/iphone/`;
  else if (/galaxy/.test(hay)) subpath = `/${locale}/galaxy/`;
  else if (/broken-phone|phone-inside|\bphone\b|oneplus|xiaomi|android/.test(hay)) subpath = `/${locale}/android/`;
  else if (/gaming-laptop|laptop-code|\blaptop\b/.test(hay)) subpath = `/${locale}/laptop/`;

  const url = new URL(`${base}${subpath}`);
  url.searchParams.set('utm_source', source);
  url.searchParams.set('utm_medium', 'social');
  url.searchParams.set('utm_campaign', `story_short_${locale}`);
  url.searchParams.set('utm_content', 'story');
  return url.toString();
}

/** Returns the reasons a story must not be produced (empty = fine). `facts` is trusted text such as device specs. */
export function storyProblems(story, { source, facts = '', topics = PHOTO_TOPICS, lang = 'ko' }) {
  const lim = LIMITS_BY_LANG[lang] || LIMITS_BY_LANG.ko;
  const promoRe = lang === 'en' ? PROMO_EN : PROMO_KO;
  const listRe = lang === 'en' ? LIST_TITLE_EN : LIST_TITLE_KO;

  const out = [];
  const shots = shotsOf(story);
  const [top, bottom] = story?.headline || [];
  if (!top || !bottom) return ['headline needs exactly two lines'];
  for (const line of [top, bottom]) if ([...line].length > lim.headline) out.push(`headline line over ${lim.headline} characters: ${line}`);
  if (listRe.test(`${top} ${bottom} ${story.title}`)) out.push('headline reads like a guide or list, not an incident');
  if (!story.title || [...story.title].length > lim.titleMax) out.push(`title is missing or over ${lim.titleMax} characters`);
  for (const k of ['question', 'answer', 'meaning']) if (!story.arc?.[k]?.trim()) out.push(`arc.${k} is missing`);
  if ((story.beats || []).length < 4 || story.beats.length > 6) out.push('needs 5 beats (4 to 6 at most)');
  if (shots.length < lim.minShots || shots.length > lim.maxShots) out.push(`needs ${lim.minShots}-${lim.maxShots} shots, has ${shots.length}`);

  const spoken = shots.map((s) => s.say || '').join(' ');
  const n = letters(spoken);
  if (n < lim.minLetters || n > lim.maxLetters) out.push(`narration has ${n} letters, allowed ${lim.minLetters}-${lim.maxLetters}`);

  shots.forEach((s, i) => {
    if (!s.say?.trim()) out.push(`shot ${i + 1} has no line`);
    else if ([...s.say].length > lim.say) out.push(`shot ${i + 1} line over ${lim.say} characters: ${s.say}`);
    if (!topics[s.photo]) out.push(`shot ${i + 1} unknown photo topic: ${s.photo}`);
    if (s.big && [...s.big].length > lim.bigMax) out.push(`shot ${i + 1} big text too long: ${s.big}`);
    if (s.stamp && [...s.stamp].length > lim.stampMax) out.push(`shot ${i + 1} stamp too long: ${s.stamp}`);
    if (PEOPLE.has(s.photo) && (s.stamp || s.mark)) out.push(`shot ${i + 1} puts a stamp or mark on a real person`);
    if (s.bars && !(s.bars.length === 2 && s.bars.every((b) => b.label && b.value > 0 && b.unit))) out.push(`shot ${i + 1} bars need two labelled values`);
    if (i >= 3 && [1, 2, 3].every((k) => shots[i - k].photo === s.photo)) out.push(`shot ${i + 1} is the fourth in a row of ${s.photo}`);
  });
  if (shots[0] && (shots[0].card || shots[0].bars)) out.push('the first shot must show the object itself, not a card');

  const visible = [top, bottom, story.title, spoken, story.comment, story.description,
    ...shots.flatMap((s) => [s.big, s.card, s.stamp, ...(s.bars || []).map((b) => `${b.label} ${b.value}${b.unit}`)])].filter(Boolean).join(' \n ');
  if (promoRe.test([top, bottom, story.title, spoken].join(' '))) out.push('promotion or fact-check wording in the story');
  const trusted = `${source} ${facts}`;
  const { good, bad } = derivedNumbers(story, numberValues(trusted));
  out.push(...bad);
  const missing = unsupportedNumbers(visible, trusted).filter((v) => !good.includes(v));
  if (missing.length) out.push(`not in the source: ${[...new Set(missing)].join(', ')}`);
  return out;
}

export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

/** Shape the renderer, reviewer and uploader already understand, plus the shot list and conversion link. */
export function toScript(story, { date, article, lang = 'ko', site = 'https://aispeclab.com' }) {
  const locale = lang === 'en' ? 'en' : 'ko';
  const slug = slugify(story.slug) || 'story';
  const siteLink = resolveStorySiteUrl(story, { lang: locale, site, source: 'youtube' });
  const baseComment = (story.comment || '').trim();
  const ctaLine =
    locale === 'en'
      ? `Check which local AI models fit your hardware (100% in-browser): ${siteLink}`
      : `내 그래픽카드·맥·폰에서 돌아가는 로컬 AI 무료 확인: ${siteLink}`;
  const pinnedCommentText = baseComment ? `${baseComment}\n\n${ctaLine}` : ctaLine;

  return {
    id: `story-${date}-${slug}-${locale}`,
    lang: locale,
    format: 'story',
    title: story.title.trim(),
    arc: story.arc,
    headline: story.headline.map((l) => l.trim()),
    description: story.description.trim(),
    siteLink,
    pinnedCommentText,
    hashtags: locale === 'en' ? ['#LocalAI', '#Hardware', '#TechNews'] : ['#AI', '#로컬AI', '#IT뉴스'],
    source: { name: article.source, url: article.url },
    beats: story.beats.map((b) => ({ narration: b.shots.map((s) => s.say.trim()).join(' '), shots: b.shots })),
  };
}
