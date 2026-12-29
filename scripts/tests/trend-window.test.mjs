import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function loadFile(name, imports = {}) {
  const source = readFileSync(new URL(`../../src/${name}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const result = {};
  new Function('exports', 'require', outputText)(result, key => imports[key]);
  return result;
}
const { trendWindow } = loadFile('lib/trend-window', { '@/types/schema': loadFile('types/schema') });
const { trendHistory, periodsFor } = loadFile('lib/trend-history');
const issue = (date, ...categories) => ({ date, slug: date, stories: categories.map(category => ({ category })) });

test('uses calendar windows and shares even when publication days are missing', () => {
  const result = trendWindow([
    issue('2026-12-15', 'hardware'), // outside
    issue('2026-12-16', 'local-ai'),
    issue('2026-12-22', 'hardware'),
    issue('2026-12-23', 'hardware'),
    issue('2026-12-29', 'hardware', 'local-ai', 'hardware'),
  ]);
  assert.equal(result.total, 4);
  assert.equal(result.previous, 2);
  assert.equal(result.topics[0].share, 75);
  assert.equal(result.topics[0].prior, 50);
  assert.equal(result.topics[0].days[1].published, false);
  assert.equal(result.topics[0].days[6].count, 2);
  assert.equal(result.topics[0].latest[0].date, '2026-12-29');
});

test('no data is different from zero share', () => {
  assert.equal(trendWindow([]), null);
  const result = trendWindow([issue('2026-12-29', 'cloud-ai'), issue('invalid', 'hardware')]);
  assert.equal(result.topics[0].prior, null);
  assert.equal(result.topics[1].share, 0);
  assert.equal(result.topics[0].days[6].published, true);
});

test('briefing counts use English terms once per story with localized drill-down links', () => {
  const edition = { date: '2026-12-28', slug: 'issue', stories: [{
    id: 'item', category: 'hardware', headline: {en:'Claude on a machine', ko:'클로드'},
    summary: {en:'Claude on NVIDIA GPUs with metadata'},
  }] };
  const [day] = trendHistory([edition], 'ko');
  assert.deepEqual(day.stories[0].terms, ['Claude', 'NVIDIA', 'GPU']);
  assert.equal(day.stories[0].headline, '클로드');
  assert.equal(day.stories[0].href, '/ko/news/issue/#story-item');
  assert.deepEqual(periodsFor(trendHistory([], 'en'), 'daily'), []);
});

test('daily and weekly periods keep gaps and use seven days across year boundaries', () => {
  const history = trendHistory(['2027-01-03','2026-12-27','2026-12-28','2026-10-01'].map(d => issue(d)), 'en');
  const days = periodsFor(history, 'daily');
  assert.equal(days.length, 14);
  assert.equal(days.at(-2).published, 0);
  const weeks = periodsFor(history, 'weekly');
  assert.equal(weeks.length, 8);
  assert.equal(weeks.at(-1).start, '2026-12-28');
  assert.equal(weeks.at(-1).end, '2027-01-03');
  assert.equal(weeks.at(-1).published, 2);
  assert.equal(weeks.at(-2).published, 1);
  assert.equal(periodsFor(history.slice(0, 22), 'weekly').length, 3);
});
