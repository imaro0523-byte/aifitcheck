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
