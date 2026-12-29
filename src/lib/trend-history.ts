import type { DailyNewsIssue, Locale } from '@/types/schema';

export const briefingGroups = [
  { name: 'AI', terms: ['ChatGPT','Gemini','Claude','Qwen','DeepSeek'] },
  { name: 'GPU · RAM', terms: ['NVIDIA','GPU','RTX','VRAM','Memory'] },
  { name: 'Mac · iOS · Android', terms: ['Mac','MacBook','iPhone','Galaxy','Android'] },
  { name: 'Codex · MCP', terms: ['Codex','Agent','MCP','Claude Code','GitHub'] },
  { name: 'OpenAI · Google', terms: ['OpenAI','Google','Anthropic','Meta','Mistral'] },
];
const terms = briefingGroups.flatMap(g => g.terms);

const matchers: Record<string,RegExp> = {
  Mac: /\bmac(?:book|os)?\b/i, Meta: /\bmeta\b/i, GPU: /\bgpus?\b/i, Agent: /\bagents?\b/i,
};

// Match the same English edition across locales. Each story counts once per term.
export function trendHistory(issues: DailyNewsIssue[], lang: Locale) {
  const dated = issues.filter(i => Number.isFinite(Date.parse(i.date))).sort((a,b) => b.date.localeCompare(a.date));
  if (!dated.length) return [];
  const anchor = Date.parse(dated[0].date);
  const day = 86400000;
  const size = Math.min(56, 1 + Math.floor((anchor - Date.parse(dated[dated.length-1].date)) / day));
  return Array.from({length:size}, (_,age) => {
    const date = new Date(anchor - age*day).toISOString().slice(0,10);
    const editions = dated.filter(i => i.date === date);
    return {date, published:editions.length > 0, stories:editions.flatMap(issue => issue.stories.map(s => {
      const body = (s.headline.en + ' ' + s.summary.en).toLowerCase();
      return {
        href: `/${lang}/news/${issue.slug}/#story-${s.id}`,
        headline:s.headline[lang] || s.headline.en, language:s.headline[lang] ? lang : 'en',
        category:s.category, terms:terms.filter(t => matchers[t]?.test(body) ?? body.includes(t.toLowerCase())),
      };
    })) };
  });
}

export type HistoryDay = ReturnType<typeof trendHistory>[number];

// Seven calendar days per weekly point. Never turn a missing edition into zero mentions.
export function periodsFor(history: HistoryDay[], period: 'daily' | 'weekly') {
  const span = period === 'daily' ? 1 : 7;
  // Drop the truncated oldest week once at least one full window is available.
  const count = history.length ? Math.min(period === 'daily' ? 14 : 8, Math.max(1, Math.floor(history.length/span))) : 0;
  return Array.from({length:count}, (_,i) => {
    const days = history.slice(i*span, (i+1)*span);
    const start = days[days.length-1].date, end = days[0].date;
    return {start, end, published:days.filter(d => d.published).length,
      stories:days.flatMap(d => d.stories)};
  }).reverse();
}
