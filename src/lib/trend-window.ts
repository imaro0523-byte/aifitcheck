import { NEWS_STORY_CATEGORIES, type DailyNewsIssue } from '@/types/schema';

// Use the latest issue as anchor so the static export never depends on the viewer's clock.
export function trendWindow(issues: DailyNewsIssue[]) {
  const day = 86400000;
  const dated = issues.map(issue => ({ issue, time: Date.parse(issue.date) }))
    .filter(row => Number.isFinite(row.time)).sort((a,b) => b.time - a.time);
  if (!dated.length) return null;
  const end = dated[0].time;
  const date = (ago: number) => new Date(end - ago * day).toISOString().slice(0, 10);
  const stories = dated.filter(row => end - row.time < 14 * day)
    .flatMap(({ issue, time }) => issue.stories.map(story => ({
      story, date: issue.date, slug: issue.slug, age: (end - time) / day,
    })));
  const current = stories.filter(s => s.age < 7);
  const previous = stories.filter(s => s.age >= 7);
  const topics = NEWS_STORY_CATEGORIES.map(category => {
    const matches = current.filter(s => s.story.category === category);
    const before = previous.filter(s => s.story.category === category).length;
    const share = current.length ? Math.round(1000 * matches.length / current.length) / 10 : null;
    const prior = previous.length ? Math.round(1000 * before / previous.length) / 10 : null;
    return {
      category, count: matches.length, before, share, prior,
      days: Array.from({ length: 7 }, (_, i) => ({
        date: date(6 - i), count: matches.filter(m => m.age === 6 - i).length,
        published: dated.some(d => d.issue.date === date(6 - i)),
      })),
      latest: matches.slice(0, 3),
    };
  }).sort((a,b) => b.count - a.count);
  return { topics, total: current.length, previous: previous.length,
    range: `${date(6)} – ${date(0)}`, priorRange: `${date(13)} – ${date(7)}` };
}
