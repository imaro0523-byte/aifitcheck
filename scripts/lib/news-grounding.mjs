/**
 * Pure (network-free) rules that keep the daily AI briefing tied to its sources.
 *
 * A story is publishable only when its article body was actually read and every
 * number it states appears in that body. Titles, TL;DRs and the source link are
 * assembled here from checked stories, never taken from free-form AI output.
 */

export const NEWS_LANGS = ['en', 'ko', 'ja', 'es'];
export const MIN_COMMENTS = 5;
export const MAX_STORIES = 6;

const UNREADABLE_HOSTS = /(^|\.)(news\.google\.com|youtube\.com|youtu\.be|x\.com|twitter\.com|reddit\.com)$/i;

export function isReadableUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !UNREADABLE_HOSTS.test(u.hostname);
  } catch {
    return false;
  }
}

/* ---------------------------------- HTML ---------------------------------- */

function decodeEntities(str) {
  return str
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => codePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => codePoint(Number(d)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&[lr]squo;/g, "'")
    .replace(/&[lr]dquo;/g, '"')
    .replace(/&[mn]dash;/g, '-')
    .replace(/&amp;/g, '&');
}

function codePoint(n) {
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
}

export function htmlToText(html) {
  const noTags = String(html || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|nav|header|footer|aside|form)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities(noTags).replace(/\s+/g, ' ').trim();
}

export function extractArticleText(html) {
  const whole = htmlToText(html);
  let best = '';
  for (const tag of ['article', 'main']) {
    for (const m of String(html || '').matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'gi'))) {
      const text = htmlToText(m[1]);
      if (text.length > best.length) best = text;
    }
    if (best.length >= 600) return best;
  }
  return whole.length > 600 || !best ? whole : best;
}

/* --------------------------------- Numbers -------------------------------- */

const CJK_UNIT = { 십: 10, 백: 100, 천: 1e3, 만: 1e4, 억: 1e8, 조: 1e12, 十: 10, 百: 100, 千: 1e3, 万: 1e4, 億: 1e8, 兆: 1e12 };
const NUM = '\\d+(?:[.,]\\d+)*';
const CJK_RE = new RegExp(`(${NUM})\\s?([십백천만억조十百千万億兆]+)`, 'y');
const WORD_SCALE_RE =
  /[\s-]?(mil millones|thousand|million|billion|trillion|millones|millón|millon|billones|mil)\b/iy;
const LETTER_SCALE_RE = /([KkMmBbTt])(?!\p{Script=Latin})/uy;
const SCALE = {
  thousand: 1e3, mil: 1e3, k: 1e3,
  million: 1e6, millón: 1e6, millon: 1e6, millones: 1e6, m: 1e6,
  billion: 1e9, 'mil millones': 1e9, b: 1e9,
  trillion: 1e12, billones: 1e12, t: 1e12,
};
const MONTHS = ['jan|ene', 'feb', 'mar', 'apr|abr', 'may', 'jun', 'jul', 'aug|ago', 'sep', 'oct', 'nov', 'dec|dic'];
const TIMES_RE = /\s?(?:[x×](?![\p{Script=Latin}\d])|배|倍)|[\s-]?(?:times|fold|veces)\b/iuy;
const TIMES_WORDS = [[2, /\b(double[sd]?|twice|half|doble|mitad)\b|두 배|절반|半分|半額/i], [3, /\b(triple[sd]?|three times)\b|세 배/i]];
const WORDS = [
  [1, /\bone\b/i], [2, /\b(two|both|double[sd]?|twice|half)\b|두 |절반|둘/i], [3, /\b(three|triple[sd]?)\b|세 /i],
  [4, /\bfour\b|네 /i], [5, /\bfive\b|다섯/i], [6, /\bsix\b|여섯/i], [7, /\bseven\b|일곱/i], [8, /\beight\b|여덟/i],
  [9, /\bnine\b|아홉/i], [10, /\bten\b/i], [11, /\beleven\b/i], [12, /\btwelve\b/i],
];

const COUNT_WORDS = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
// "one million", "a million-token window", "per million tokens". "Millions of" is not a number.
const SPELLED_SCALE_RE = /(?<![\d.,]\s?-?)\b(?:(a|one|two|three|four|five|six|seven|eight|nine|ten)[\s-])?(thousand|million|billion|trillion)\b/gi;
const ONE_PERIOD_RE = /\ban?\s(?:year|month|week|day|hour|minute|second)\b/i;
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Every way a digit group can be read: "1,250" is 1250 in English and 1.25 in Spanish. */
function readings(raw) {
  if (/^\d+$/.test(raw)) return [Number(raw)];
  if (/^\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(raw)) return [Number(raw.replace(/,/g, ''))];
  if (/^\d{1,3}(\.\d{3}){2,}(,\d+)?$/.test(raw)) return [Number(raw.replace(/\./g, '').replace(',', '.'))];
  if (/^\d{1,3},\d{3}\.\d+$/.test(raw)) return [Number(raw.replace(',', ''))];
  if (/^\d{1,3}\.\d{3},\d+$/.test(raw)) return [Number(raw.replace('.', '').replace(',', '.'))];
  if (/^\d{1,3},\d{3}$/.test(raw)) return [Number(raw.replace(',', '')), Number(raw.replace(',', '.'))];
  if (/^\d{1,3}\.\d{3}$/.test(raw)) return [Number(raw), Number(raw.replace('.', ''))];
  if (/^\d+[.,]\d+$/.test(raw)) return [Number(raw.replace(',', '.'))];
  return [raw]; // version strings such as 4.1.2
}

const scaled = (values, by) => values.map((v) => (typeof v === 'number' ? Number((v * by).toPrecision(12)) : v));

function matchAt(re, text, index) {
  re.lastIndex = index;
  return re.exec(text);
}

/** One entry per number; each lists its possible values. Multipliers are "x10", so "$10" never proves "10x". */
function numberTokens(input) {
  const text = String(input || '').normalize('NFKC');
  const numRe = new RegExp(NUM, 'g');
  const tokens = [];
  let m;
  while ((m = numRe.exec(text))) {
    let end = m.index + m[0].length;
    let cjk = matchAt(CJK_RE, text, m.index);
    if (cjk) {
      let total = 0;
      let lastUnit = Infinity;
      end = m.index;
      while (cjk) {
        const unit = [...cjk[2]].reduce((acc, ch) => acc * CJK_UNIT[ch], 1);
        if (unit >= lastUnit) break;
        total += Number(readings(cjk[1])[0]) * unit;
        lastUnit = unit;
        end = cjk.index + cjk[0].length;
        const gap = text[end] === ' ' ? 1 : 0;
        cjk = matchAt(CJK_RE, text, end + gap);
      }
      const tail = matchAt(/ ?(\d,\d{3}|\d{3,4})(?![\d.,]*\d)/y, text, end);
      if (tail && lastUnit >= 1e4) {
        total += Number(tail[1].replace(',', ''));
        end = tail.index + tail[0].length;
      }
      tokens.push([Number(total.toPrecision(12))]);
      numRe.lastIndex = end;
      continue;
    }
    const base = readings(m[0]);
    const word = matchAt(WORD_SCALE_RE, text, end);
    const letter = word ? null : matchAt(LETTER_SCALE_RE, text, end);
    if (word) tokens.push(scaled(base, SCALE[word[1].toLowerCase()]));
    else if (letter) {
      const big = scaled(base, SCALE[letter[1].toLowerCase()]);
      // "5m" may be minutes or metres; "5M" is always millions.
      tokens.push(/[mbt]/.test(letter[1]) ? [...big, ...base] : big);
    } else if (matchAt(TIMES_RE, text, end)) tokens.push(base.map((v) => `x${v}`));
    else tokens.push(base);
  }
  return tokens;
}

export function numberValues(text) {
  return new Set(numberTokens(text).flat());
}

function sourceNumbers(source) {
  const values = numberValues(source);
  MONTHS.forEach((names, i) => {
    const month = `(?:${names})[a-z]*\\.?`;
    if (new RegExp(`\\b${month}\\s+(?:de\\s+)?\\d|\\d\\s+(?:de\\s+)?${month}`, 'i').test(source)) values.add(i + 1);
  });
  MONTH_NAMES.forEach((name, i) => {
    // "May" and "March" are also ordinary words, so those two need a date-like word in front.
    const lead = name === 'May' || name === 'March' ? '\\b(?:[Ii]n|[Ss]ince|[Uu]ntil|[Bb]y|[Ee]arly|[Ll]ate|[Ll]ast|[Tt]his|[Nn]ext) ' : '\\b';
    if (new RegExp(`${lead}${name}\\b`).test(source)) values.add(i + 1);
  });
  for (const [, count, scale] of String(source || '').matchAll(SPELLED_SCALE_RE)) {
    values.add(COUNT_WORDS[(count || 'one').toLowerCase()] * SCALE[scale.toLowerCase()]);
  }
  if (/\bdecade\b/i.test(source)) values.add(10);
  if (ONE_PERIOD_RE.test(source)) values.add(1);
  for (const [value, re] of TIMES_WORDS) if (re.test(source)) values.add(`x${value}`);
  WORDS.forEach(([value, re]) => {
    const times = new RegExp(`(?:${re.source})[\\s-]?(?:times|fold)`, 'i');
    if (value > 1 && times.test(source)) values.add(`x${value}`);
  });
  for (const [value, re] of WORDS) if (re.test(source)) values.add(value);
  return values;
}

export function unsupportedNumbers(text, source) {
  const known = sourceNumbers(source);
  return numberTokens(text)
    .filter((alternatives) => !alternatives.some((v) => known.has(v)))
    .map(([v]) => (typeof v === 'string' && v.startsWith('x') ? Number(v.slice(1)) : v));
}

/* --------------------------------- Stories -------------------------------- */

function textProblems(value, label) {
  const out = [];
  for (const lang of NEWS_LANGS) {
    const t = value?.[lang];
    if (typeof t !== 'string' || !t.trim()) out.push(`${label}.${lang} is missing`);
    else if (/https?:|www\.|<\/?[a-z]/i.test(t)) out.push(`${label}.${lang} contains a link or markup`);
  }
  return out;
}

function groundingProblems(value, label, source) {
  const out = textProblems(value, label);
  if (out.length) return out;
  for (const lang of NEWS_LANGS) {
    const missing = unsupportedNumbers(value[lang], source);
    if (missing.length) out.push(`${label}.${lang}: not in the source: ${missing.join(', ')}`);
  }
  return out;
}

// The outside headline is left out on purpose: "10x drop in cost" was only ever in a headline.
const sourceOf = (article, dateStr) =>
  `${article.body} ${article.published || ''} ${String(dateStr).slice(0, 4)}`;

/** Returns the reasons a story must not be published (empty = fine). */
export function checkStory(story, { articles, catalogFacts, dateStr }) {
  const article = articles.get(story?.articleId);
  if (!article) return [`unknown article: ${story?.articleId}`];
  const source = sourceOf(article, dateStr);
  return [
    ...groundingProblems(story.headline, 'headline', source),
    ...groundingProblems(story.keyPoint, 'keyPoint', source),
    ...groundingProblems(story.summary, 'summary', source),
    ...groundingProblems(story.hardwareTakeaway, 'hardwareTakeaway', `${source} ${catalogFacts || ''}`),
  ];
}

/** Keeps only stories the second AI pass explicitly approved. */
export function applyVerdicts(stories, verdicts) {
  if (!Array.isArray(verdicts)) return [];
  return stories.flatMap((story, index) => {
    const v = verdicts.find((x) => x?.index === index);
    if (v?.supported !== true) return [];
    if (v.reactionSupported === true) return [story];
    const { communityReaction: _dropped, ...rest } = story;
    return [rest];
  });
}

/* ---------------------------------- Issue --------------------------------- */

const NO_REACTION = {
  en: 'We found no sizeable public discussion of this yet, so we are not guessing at reactions. See the original source.',
  ko: '아직 공개된 토론이 충분하지 않아 반응을 추측해 싣지 않았습니다. 자세한 내용은 원문에서 확인하세요.',
  ja: 'まだ十分な公開議論が見つからないため、反応は推測で掲載していません。詳細は元記事をご確認ください。',
  es: 'Aún no hay un debate público amplio, así que no inventamos reacciones. Consulta la fuente original.',
};
const NO_DEBATE = {
  en: "Today's stories are based on the original sources. None had enough public comments to summarise a debate.",
  ko: '오늘 소식은 원문을 기준으로 정리했습니다. 공개 댓글이 충분히 모인 기사가 없어 토론 요약은 싣지 않았습니다.',
  ja: '本日のニュースは元記事に基づいています。公開コメントが十分に集まった記事がないため、議論の要約は掲載していません。',
  es: 'Las noticias de hoy se basan en las fuentes originales. Ninguna reunía comentarios suficientes para resumir un debate.',
};
const NO_OPINION = {
  en: 'No verified opinions to report yet.',
  ko: '아직 확인된 의견이 없습니다.',
  ja: '確認できた意見はまだありません。',
  es: 'Todavía no hay opiniones verificadas.',
};

const perLang = (fn) => Object.fromEntries(NEWS_LANGS.map((lang) => [lang, fn(lang)]));

function acceptedReaction(story, article, dateStr) {
  if ((article.comments || []).length < MIN_COMMENTS || !story.communityReaction) return NO_REACTION;
  const source = `${sourceOf(article, dateStr)} ${article.comments.join(' ')}`;
  return groundingProblems(story.communityReaction, 'communityReaction', source).length ? NO_REACTION : story.communityReaction;
}

function acceptedPulse(pulse, stories, articles, dateStr) {
  const bottomLine = stories[0].hardwareTakeaway;
  const discussed = [...articles.values()].filter((a) => (a.comments || []).length >= MIN_COMMENTS);
  const source = discussed.map((a) => `${sourceOf(a, dateStr)} ${a.comments.join(' ')}`).join(' ');
  const ok =
    pulse &&
    discussed.length > 0 &&
    ['hotDebate', 'praised', 'criticized'].every((k) => groundingProblems(pulse[k], k, source).length === 0);
  if (!ok) return { hotDebate: NO_DEBATE, praised: NO_OPINION, criticized: NO_OPINION, bottomLine };
  return { hotDebate: pulse.hotDebate, praised: pulse.praised, criticized: pulse.criticized, bottomLine };
}

/** Assembles a schema-complete issue from stories that already passed every check. */
export function buildIssue({ stories, pulse, articles, dateStr, issueNumber, idPrefix = 'am' }) {
  const more = stories.length - 1;
  const first = stories[0].headline;
  const issueStories = stories.map((s, i) => {
    const article = articles.get(s.articleId);
    return {
      id: `${dateStr}-${idPrefix}-${i + 1}`,
      category: s.category,
      headline: s.headline,
      summary: s.summary,
      communityReaction: acceptedReaction(s, article, dateStr),
      hardwareTakeaway: s.hardwareTakeaway,
      sourceName: article.source,
      sourceUrl: article.url,
      ...(s.relatedModelSlug ? { relatedModelSlug: s.relatedModelSlug } : {}),
      ...(s.relatedDeviceSlug ? { relatedDeviceSlug: s.relatedDeviceSlug } : {}),
    };
  });
  return {
    slug: `${dateStr}-daily-ai-briefing`,
    issueNumber,
    date: dateStr,
    badge: {
      en: `Issue #${issueNumber} · ${dateStr}`,
      ko: `제${issueNumber}호 · ${dateStr} 데일리 브리핑`,
      ja: `第${issueNumber}号 · ${dateStr}`,
      es: `Edición #${issueNumber} · ${dateStr}`,
    },
    title: more
      ? {
          en: `${first.en} (+${more} more AI ${more > 1 ? 'stories' : 'story'})`,
          ko: `${first.ko} 외 ${more}건`,
          ja: `${first.ja} ほか${more}件`,
          es: `${first.es} y ${more} más`,
        }
      : first,
    subtitle: {
      en: 'Written from the original articles, with every figure checked against its source.',
      ko: '원문을 직접 읽고 쓴 소식입니다. 본문의 숫자는 모두 출처와 대조했습니다.',
      ja: '元記事を読んで書いたニュースです。本文の数値はすべて出典と照合しています。',
      es: 'Escrito a partir de los artículos originales, con cada cifra contrastada con su fuente.',
    },
    tldr: perLang((lang) => stories.map((s) => s.keyPoint[lang])),
    stories: issueStories,
    communityPulse: acceptedPulse(pulse, stories, articles, dateStr),
    shortsIdea: first,
    sourcesTracked: [...new Set(issueStories.map((s) => s.sourceName))],
    readingTimeMin: Math.max(2, stories.length),
  };
}

/** Adds later stories to an already published issue without touching what readers saw. */
export function mergeIntoIssue(existing, addition) {
  const room = Math.max(0, MAX_STORIES - existing.stories.length);
  const extra = addition.stories.slice(0, room);
  return {
    ...existing,
    stories: [...existing.stories, ...extra],
    tldr: perLang((lang) => [
      ...(existing.tldr[lang] || existing.tldr.en),
      ...addition.tldr[lang].slice(0, extra.length),
    ]),
    sourcesTracked: [...new Set([...existing.sourcesTracked, ...extra.map((s) => s.sourceName)])],
  };
}
