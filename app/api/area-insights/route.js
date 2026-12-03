import { database } from '../../../lib/db';
import { cachedQuery } from '../../../lib/query-cache';
import { FORECAST_QUARTER, previousQuarters } from '../../../lib/quarters';

export const dynamic = 'force-dynamic';

const age = ['age_10', 'age_20', 'age_30', 'age_40', 'age_50', 'age_60_plus'];
const gender = ['male', 'female'];
const day = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const time = ['time_00_06', 'time_06_11', 'time_11_14', 'time_14_17', 'time_17_21', 'time_21_24'];
const salesColumns = ['month_sales_amt', 'weekend_sales_amt', ...[...age, ...gender, ...day, ...time].flatMap(key => [`${key}_sales_amt`, `${key}_sales_cnt`])];
const floatingColumns = [...age, ...gender, ...day, ...time].map(key => `${key}_floating_pop`);
const storeColumns = ['total_store_cnt', 'open_store_cnt', 'close_store_cnt', 'general_store_cnt', 'franchise_store_cnt'];
const residentColumns = ['total_resident_pop', 'total_household_cnt', 'apt_household_cnt', 'non_apt_household_cnt', ...age.map(key => `${key}_resident_pop`)];
const workerColumns = ['total_worker_pop', ...age.map(key => `${key}_worker_pop`)];
const facilityColumns = ['subway_station_cnt', 'bus_stop_cnt', 'railway_station_cnt', 'bus_terminal_cnt', 'airport_cnt', 'kindergarten_cnt', 'elementary_cnt', 'middle_school_cnt', 'high_school_cnt', 'university_cnt', 'general_hospital_cnt', 'hospital_cnt', 'pharmacy_cnt', 'gov_office_cnt', 'bank_cnt', 'department_store_cnt', 'supermarket_cnt', 'theater_cnt', 'lodging_cnt'];
const object = (alias, columns) => `CASE WHEN ${alias}.area_code IS NULL THEN NULL ELSE jsonb_build_object(${columns.map(column => `'${column}', ${alias}.${column}`).join(', ')}) END`;

export async function POST(request) {
  try {
    const { industry, areas } = await request.json();
    if (!/^CS\d{6}$/.test(industry || '') || !Array.isArray(areas) || !areas.length || areas.length > 50 || areas.some(area => !/^\d{7}$/.test(area))) {
      return Response.json({ error: '조회 조건을 확인해 주세요.' }, { status: 400 });
    }
    const codes = [...new Set(areas)].sort();
    const quarter = previousQuarters(FORECAST_QUARTER, 1)[0];
    const rows = await cachedQuery(`area-insights-v1:${quarter}:${industry}:${codes.join(',')}`, 15 * 60 * 1000, async () => {
      const result = await database().query(`
        SELECT trim(a.area_code) AS area_code, ${object('s', salesColumns)} AS sales, ${object('st', storeColumns)} AS store,
          ${object('f', floatingColumns)} AS floating, ${object('r', residentColumns)} AS resident,
          ${object('w', workerColumns)} AS worker, ${object('fc', facilityColumns)} AS facility
        FROM public.area a
        LEFT JOIN public.sales s ON s.area_code = a.area_code AND s.industry_code = $2 AND s.quarter_code = $3
        LEFT JOIN public.store st ON st.area_code = a.area_code AND st.industry_code = $2 AND st.quarter_code = $3
        LEFT JOIN public.floating_pop f ON f.area_code = a.area_code AND f.quarter_code = $3
        LEFT JOIN public.resident_pop r ON r.area_code = a.area_code AND r.quarter_code = $3
        LEFT JOIN public.worker_pop w ON w.area_code = a.area_code AND w.quarter_code = $3
        LEFT JOIN public.facility fc ON fc.area_code = a.area_code AND fc.quarter_code = $3
        WHERE a.area_code::text = ANY($1::text[])`, [codes, industry, quarter]);
      return result.rows;
    });
    return Response.json({ quarter, rows });
  } catch (error) {
    console.error('Area insights query failed:', error.message);
    return Response.json({ error: '상권 실적을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' }, { status: 503 });
  }
}
