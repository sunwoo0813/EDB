import { database } from '../../../lib/db';
import { cachedQuery } from '../../../lib/query-cache';

export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const metadata = await cachedQuery('metadata', 60 * 60 * 1000, async () => {
      const db = database();
      const industries = await db.query('SELECT industry_code AS code, industry_name AS name FROM public.industry ORDER BY industry_name');
      const districts = await db.query('SELECT district_code AS code, district_name AS name FROM public.district ORDER BY district_name');
      const types = await db.query('SELECT area_type_code AS code, area_type_name AS name FROM public.area_type ORDER BY area_type_code');
      return { industries: industries.rows, districts: districts.rows, types: types.rows };
    });
    return Response.json(metadata);
  } catch (error) {
    console.error('Metadata query failed:', error.message);
    return Response.json({ error: '데이터베이스에 연결하지 못했습니다. 서버 설정을 확인해 주세요.' }, { status: 503 });
  }
}
