// Run: node --test scripts/tests/site/*.test.mjs   (needs Node 22.18+ to import TypeScript)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { localizeForClient } from '../../../src/lib/localize.ts';

const pickText = (map, locale) => map[locale] ?? map.en; // same rule as src/lib/i18n.ts
const read = (name) => JSON.parse(fs.readFileSync(`src/data/${name}.json`, 'utf8'));
const DATA = ['devices', 'local-models', 'cloud-ai', 'rankings', 'trends', 'news', 'hardware-roi'];
const LOCALES = ['en', 'ko', 'ja', 'zh-cn', 'zh-tw', 'vi', 'id', 'th', 'es', 'hi', 'ar', 'fr', 'de', 'pt', 'it'];
const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v) && 'en' in v && Object.keys(v).every((k) => LOCALES.includes(k));

test('every text a visitor sees is unchanged, in every language, for all site data', () => {
  const compare = (full, slim, locale) => {
    if (isMap(full)) return assert.deepEqual(pickText(slim, locale), pickText(full, locale));
    if (full && typeof full === 'object') {
      assert.deepEqual(Object.keys(slim), Object.keys(full));
      for (const k of Object.keys(full)) compare(full[k], slim[k], locale);
      return;
    }
    assert.equal(slim, full);
  };
  for (const name of DATA) {
    const full = read(name);
    for (const locale of LOCALES) compare(full, localizeForClient(full, locale), locale);
  }
});

test('other languages are not sent', () => {
  assert.deepEqual(localizeForClient({ a: { en: 'x', ko: '가', hi: 'ह' } }, 'ko'), { a: { en: '가' } });
});

test('the source data is not modified', () => {
  const data = [{ t: { en: 'x', ko: '가' } }];
  localizeForClient(data, 'ko');
  assert.deepEqual(data, [{ t: { en: 'x', ko: '가' } }]);
});

test('home page data shrinks to less than half', () => {
  const full = [read('devices'), read('local-models'), read('cloud-ai').services];
  const size = (v) => JSON.stringify(v).length;
  assert.ok(size(localizeForClient(full, 'ko')) < size(full) / 2);
});

test('no client component reaches the full catalogue, directly or through a helper', () => {
  const resolve = (spec) =>
    [`${spec}.ts`, `${spec}.tsx`, spec].map((f) => f.replace('@/', 'src/')).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
  const importsOf = (file) =>
    [...fs.readFileSync(file, 'utf8').matchAll(/^(?:import|export)(?!\s+type\b)[^;]*?from ['"](@\/[^'"]+)['"]/gm)].map((m) => resolve(m[1]));
  const reaches = (file, seen = new Set()) => {
    if (!file || seen.has(file) || file.endsWith('.json')) return false;
    seen.add(file);
    return file === 'src/lib/catalog.ts' || importsOf(file).some((f) => reaches(f, seen));
  };
  const clients = fs
    .readdirSync('src/components', { recursive: true })
    .map((f) => `src/components/${f.replaceAll('\\', '/')}`)
    .filter((f) => f.endsWith('.tsx') && /^['"]use client['"]/.test(fs.readFileSync(f, 'utf8')));
  assert.ok(clients.length > 5);
  assert.deepEqual(clients.filter((f) => reaches(f)), []);
});
