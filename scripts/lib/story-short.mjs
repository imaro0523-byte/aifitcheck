/**
 * Rules for story Shorts (network-free). See SHORTS_VIRAL_FORMULA.md for the evidence behind them.
 *
 * A story Short tells one incident, not a spec sheet: a fixed two-line headline, a real object on
 * screen from the first frame, a new shot every couple of seconds, and no channel promotion.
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

const PROMO = /프로필|링크|구독|좋아요|댓글로 남|댓글에 남|관련 ?영상|aispeclab|팩트 ?체크|총정리/i;
const LIST_TITLE = /추천|총정리|가이드|\d+가지|비교 정리|등급/;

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

/** Returns the reasons a story must not be produced (empty = fine). `facts` is trusted text such as device specs. */
export function storyProblems(story, { source, facts = '', topics = PHOTO_TOPICS }) {
  const out = [];
  const shots = shotsOf(story);
  const [top, bottom] = story?.headline || [];
  if (!top || !bottom) return ['headline needs exactly two lines'];
  for (const line of [top, bottom]) if ([...line].length > LIMITS.headline) out.push(`headline line over ${LIMITS.headline} characters: ${line}`);
  if (LIST_TITLE.test(`${top} ${bottom} ${story.title}`)) out.push('headline reads like a guide or list, not an incident');
  if (!story.title || [...story.title].length > 40) out.push('title is missing or over 40 characters');
  for (const k of ['question', 'answer', 'meaning']) if (!story.arc?.[k]?.trim()) out.push(`arc.${k} is missing`);
  if ((story.beats || []).length < 4 || story.beats.length > 6) out.push('needs 5 beats (4 to 6 at most)');
  if (shots.length < LIMITS.minShots || shots.length > LIMITS.maxShots) out.push(`needs ${LIMITS.minShots}-${LIMITS.maxShots} shots, has ${shots.length}`);

  const spoken = shots.map((s) => s.say || '').join(' ');
  const n = letters(spoken);
  if (n < LIMITS.minLetters || n > LIMITS.maxLetters) out.push(`narration has ${n} letters, allowed ${LIMITS.minLetters}-${LIMITS.maxLetters}`);

  shots.forEach((s, i) => {
    if (!s.say?.trim()) out.push(`shot ${i + 1} has no line`);
    else if ([...s.say].length > LIMITS.say) out.push(`shot ${i + 1} line over ${LIMITS.say} characters: ${s.say}`);
    if (!topics[s.photo]) out.push(`shot ${i + 1} unknown photo topic: ${s.photo}`);
    if (s.big && [...s.big].length > 9) out.push(`shot ${i + 1} big text too long: ${s.big}`);
    if (s.stamp && [...s.stamp].length > 4) out.push(`shot ${i + 1} stamp too long: ${s.stamp}`);
    if (PEOPLE.has(s.photo) && (s.stamp || s.mark)) out.push(`shot ${i + 1} puts a stamp or mark on a real person`);
    if (s.bars && !(s.bars.length === 2 && s.bars.every((b) => b.label && b.value > 0 && b.unit))) out.push(`shot ${i + 1} bars need two labelled values`);
    if (i >= 3 && [1, 2, 3].every((k) => shots[i - k].photo === s.photo)) out.push(`shot ${i + 1} is the fourth in a row of ${s.photo}`);
  });
  if (shots[0] && (shots[0].card || shots[0].bars)) out.push('the first shot must show the object itself, not a card');

  const visible = [top, bottom, story.title, spoken, story.comment, story.description,
    ...shots.flatMap((s) => [s.big, s.card, s.stamp, ...(s.bars || []).map((b) => `${b.label} ${b.value}${b.unit}`)])].filter(Boolean).join(' \n ');
  if (PROMO.test([top, bottom, story.title, spoken].join(' '))) out.push('promotion or fact-check wording in the story');
  const trusted = `${source} ${facts}`;
  const { good, bad } = derivedNumbers(story, numberValues(trusted));
  out.push(...bad);
  const missing = unsupportedNumbers(visible, trusted).filter((v) => !good.includes(v));
  if (missing.length) out.push(`not in the source: ${[...new Set(missing)].join(', ')}`);
  return out;
}

export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

/** Shape the renderer, reviewer and uploader already understand, plus the shot list. */
export function toScript(story, { date, article }) {
  const slug = slugify(story.slug) || 'story';
  return {
    id: `story-${date}-${slug}-ko`,
    lang: 'ko',
    format: 'story',
    title: story.title.trim(),
    arc: story.arc,
    headline: story.headline.map((l) => l.trim()),
    description: story.description.trim(),
    pinnedCommentText: story.comment.trim(),
    hashtags: ['#AI', '#로컬AI', '#IT뉴스'],
    source: { name: article.source, url: article.url },
    beats: story.beats.map((b) => ({ narration: b.shots.map((s) => s.say.trim()).join(' '), shots: b.shots })),
  };
}
