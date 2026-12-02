export const WEIGHTS = {
  balanced: [20, 20, 20, 20, 20],
  sales: [40, 10, 15, 20, 15],
  low_cost: [15, 40, 15, 10, 20],
  stable: [10, 15, 30, 10, 35],
  traffic: [20, 10, 10, 45, 15],
};

export const SCORE_LABELS = ['매출', '비용', '경쟁', '유동인구', '안정'];

// Equivalent to PERCENT_RANK with the least favorable values first.
export function scoreCandidates(rows) {
  const scored = rows.map(row => ({ ...row, scores: Array(5).fill(0) }));
  const metrics = [
    r => Number(r.pred_sales_amt),
    r => -Number(r.pred_rent),
    r => -Number(r.pred_store_cnt) / Number(r.pred_floating_pop),
    r => Number(r.pred_floating_pop),
    r => -Number(r.sales_cv),
  ];
  metrics.forEach((metric, index) => {
    const sorted = [...scored].sort((a, b) => metric(a) - metric(b));
    let rank = 0;
    sorted.forEach((row, i) => {
      if (i && metric(row) !== metric(sorted[i - 1])) rank = i;
      row.scores[index] = sorted.length > 1 ? 100 * rank / (sorted.length - 1) : 0;
    });
  });
  return scored;
}

export function rankCandidates(scored, preset) {
  const weights = WEIGHTS[preset] || WEIGHTS.balanced;
  return scored.map(row => ({ ...row, totalScore: row.scores.reduce((sum, score, i) => sum + score * weights[i], 0) / 100 }))
    .sort((a, b) => b.totalScore - a.totalScore || Number(b.pred_sales_amt) - Number(a.pred_sales_amt) || a.area_code.localeCompare(b.area_code))
    .map((row, index) => ({ ...row, recommendationRank: index + 1 }));
}

export function sortCandidates(ranked, sort) {
  const spec = { sales: ['pred_sales_amt', -1], stable: ['pred_store_cnt', 1], traffic: ['pred_floating_pop', -1], low_cost: ['pred_rent', 1] };
  if (!spec[sort]) return ranked;
  const [key, direction] = spec[sort];
  return [...ranked].sort((a, b) => direction * (Number(a[key]) - Number(b[key])) || a.recommendationRank - b.recommendationRank);
}
