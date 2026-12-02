import { database } from '../../../lib/db';
import { cachedQuery } from '../../../lib/query-cache';
import { FORECAST_QUARTER, previousQuarters } from '../../../lib/quarters';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const area = params.get('area');
  const industry = params.get('industry');
  if (!/^\d{7}$/.test(area || '') || !/^CS\d{6}$/.test(industry || '')) {
    return Response.json({ error: '조회 조건을 확인해 주세요.' }, { status: 400 });
  }
  try {
    const rows = await cachedQuery(`history-v3:${area}:${industry}:${FORECAST_QUARTER}`, 15 * 60 * 1000, async () => {
      const result = await database().query(`
        SELECT q.quarter_code, s.month_sales_amt AS previous_sales_amt,
          st.total_store_cnt AS previous_store_cnt,
          f.total_floating_pop AS previous_floating_pop, r.converted_rent AS previous_rent
        FROM unnest($3::text[]) AS q(quarter_code)
        LEFT JOIN public.sales s ON s.area_code = $1 AND s.industry_code = $2 AND s.quarter_code = q.quarter_code
        LEFT JOIN public.store st ON st.area_code = $1 AND st.industry_code = $2 AND st.quarter_code = q.quarter_code
        LEFT JOIN public.floating_pop f ON f.area_code = $1 AND f.quarter_code = q.quarter_code
        LEFT JOIN public.rent r ON r.area_code = $1 AND r.quarter_code = q.quarter_code
        ORDER BY q.quarter_code`, [area, industry, previousQuarters(FORECAST_QUARTER)]);
      return result.rows;
    });
    return Response.json({ rows });
  } catch (error) {
    console.error('History query failed:', error.message);
    return Response.json({ error: '분기별 실적을 불러오지 못했습니다.' }, { status: 503 });
  }
}
