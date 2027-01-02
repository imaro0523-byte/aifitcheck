import test from 'node:test';
import assert from 'node:assert/strict';
import { isRentalAd } from '../lib/hardware-news.mjs';

test('hourly GPU rental offers are ads, not hardware news', () => {
  assert.equal(isRentalAd('RTX 5090 32GB GPU 대여, $0.66/시간부터 (2026년 12월) | OrcaCompute'), true);
  assert.equal(isRentalAd('Rent an RTX 5090 from $0.66/hr'), true);
});

test('news about prices, launches and the rental market stays', () => {
  for (const title of [
    '엔비디아 그래픽카드 RTX 5090, 韓 물량 中 유출',
    'RTX 5090 출시 24시간 만에 품절',
    'GPU 대여 시장 1년 새 두 배 성장',
    'Current RTX 5090 prices fall within 24 hours',
    'M6 Mac mini and Mac Studio hit best Amazon prices ever at up to $300 off to kick off 2027',
  ]) assert.equal(isRentalAd(title), false, title);
});
