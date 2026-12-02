import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreCandidates, rankCandidates, sortCandidates, WEIGHTS } from '../lib/recommendations.mjs';

const candidates = [
  { area_code: 'a', pred_sales_amt: 10, pred_rent: 100, pred_store_cnt: 5, pred_floating_pop: 100, sales_cv: 0.2 },
  { area_code: 'b', pred_sales_amt: 20, pred_rent: 50, pred_store_cnt: 2, pred_floating_pop: 200, sales_cv: 0.1 },
  { area_code: 'c', pred_sales_amt: 20, pred_rent: 75, pred_store_cnt: 4, pred_floating_pop: 100, sales_cv: 0.3 },
];

test('percent ranks respect direction, ties and competition density', () => {
  const rows = scoreCandidates(candidates);
  assert.deepEqual(rows.map(r => r.scores[0]), [0, 50, 50]);
  assert.deepEqual(rows.map(r => r.scores[1]), [0, 100, 50]);
  assert.deepEqual(rows.map(r => r.scores[2]), [0, 100, 50]);
  assert.deepEqual(rows.map(r => r.scores[4]), [50, 100, 0]);
});

test('empty and single-candidate sets match PERCENT_RANK', () => {
  assert.deepEqual(scoreCandidates([]), []);
  assert.deepEqual(scoreCandidates([candidates[0]])[0].scores, [0, 0, 0, 0, 0]);
});

test('weights total 100 and changing profile preserves the sub-scores', () => {
  Object.values(WEIGHTS).forEach(w => assert.equal(w.reduce((a, b) => a + b, 0), 100));
  const scored = scoreCandidates(candidates);
  const balanced = rankCandidates(scored, 'balanced');
  const sales = rankCandidates(scored, 'sales');
  assert.equal(balanced[0].area_code, 'b');
  assert.deepEqual(balanced.find(r => r.area_code === 'a').scores, sales.find(r => r.area_code === 'a').scores);
  assert.notEqual(balanced.find(r => r.area_code === 'a').totalScore, sales.find(r => r.area_code === 'a').totalScore);
});

test('changing display sort preserves recommendation ranks', () => {
  const ranked = rankCandidates(scoreCandidates(candidates), 'balanced');
  const sorted = sortCandidates(ranked, 'sales');
  assert.equal(sorted[0].area_code, 'b');
  assert.equal(sorted.find(r => r.area_code === 'a').recommendationRank, ranked.find(r => r.area_code === 'a').recommendationRank);
});
