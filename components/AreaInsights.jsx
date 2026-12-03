'use client';

import { useEffect, useState } from 'react';
import { FORECAST_QUARTER, previousQuarters, quarterLabel } from '../lib/quarters';

const quarter = quarterLabel(previousQuarters(FORECAST_QUARTER, 1)[0]);
const panel = 'bg-surface-card rounded-md p-space-4 shadow-[0_1px_2px_rgba(0,0,0,0.12)]';
const groups = {
  age: ['연령대별', ['10대','20대','30대','40대','50대','60대 이상'], ['age_10','age_20','age_30','age_40','age_50','age_60_plus']],
  gender: ['성별', ['남성','여성'], ['male','female']],
  day: ['요일별', ['월','화','수','목','금','토','일'], ['mon','tue','wed','thu','fri','sat','sun']],
  time: ['시간대별', ['00~06시','06~11시','11~14시','14~17시','17~21시','21~24시'], ['time_00_06','time_06_11','time_11_14','time_14_17','time_17_21','time_21_24']],
};
const facilityGroups = [
  ['교통', [['지하철역','subway_station_cnt'],['버스정류장','bus_stop_cnt'],['기차역','railway_station_cnt'],['버스터미널','bus_terminal_cnt'],['공항','airport_cnt']]],
  ['교육', [['유치원','kindergarten_cnt'],['초등학교','elementary_cnt'],['중학교','middle_school_cnt'],['고등학교','high_school_cnt'],['대학교','university_cnt']]],
  ['의료', [['종합병원','general_hospital_cnt'],['병원','hospital_cnt'],['약국','pharmacy_cnt']]],
  ['생활·여가', [['관공서','gov_office_cnt'],['은행','bank_cnt'],['백화점','department_store_cnt'],['슈퍼마켓','supermarket_cnt'],['극장','theater_cnt'],['숙박시설','lodging_cnt']]],
];
const format = (value, unit = '') => value == null || !Number.isFinite(Number(value)) ? '자료 없음' : `${Math.round(Number(value)).toLocaleString('ko-KR')}${unit}`;

function useInsights(industry, areas) {
  const [state, setState] = useState({ loading: true, rows: {}, error: '' });
  const key = [...new Set(areas)].sort().join(',');
  useEffect(() => {
    if (!industry || !key) return;
    const controller = new AbortController();
    const codes = key.split(',');
    setState({ loading: true, rows: {}, error: '' });
    (async () => {
      const rows = {};
      // Bound each request and avoid concurrent bursts against the small database pool.
      for (let i = 0; i < codes.length; i += 50) {
        const response = await fetch('/api/area-insights', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ industry, areas: codes.slice(i, i + 50) }), signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || '상권 실적을 불러오지 못했습니다.');
        data.rows.forEach(row => { rows[row.area_code] = row; });
      }
      setState({ loading: false, rows, error: '' });
    })().catch(error => { if (error.name !== 'AbortError') setState({ loading: false, rows: {}, error: error.message }); });
    return () => controller.abort();
  }, [industry, key]);
  return state;
}

function Tabs({ label, items, value, onChange }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">{items.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={'rounded-pill border px-4 py-2 text-label-sm font-label ' + (value === id ? 'bg-house-green text-white border-primary' : 'bg-white text-primary border-border-subtle hover:bg-green-light/40')}>{text}</button>)}</div>;
}

function Bars({ source, group, suffix, unit }) {
  const [, labels, keys] = groups[group];
  const values = keys.map(key => source?.[`${key}_${suffix}`]);
  const valid = values.filter(value => value != null && Number.isFinite(Number(value)));
  const max = Math.max(0, ...valid.map(Number));
  if (!valid.length) return <p className="text-body-sm text-on-surface-soft py-4">자료 없음</p>;
  return <div className="grid gap-3 mt-4">{labels.map((label, i) => <div key={label} className="grid grid-cols-[76px_minmax(100px,1fr)_130px] items-center gap-3 text-body-sm"><span>{label}</span><div className="h-3 rounded-pill bg-surface-cool overflow-hidden" aria-hidden="true"><div className="h-full rounded-pill bg-primary-accent" style={{ width: `${values[i] == null || !max ? 0 : Math.max(0, Number(values[i]) / max * 100)}%` }}/></div><span className="text-right tabular-nums">{format(values[i], unit)}</span></div>)}</div>;
}

function Stat({ label, value, unit = '' }) {
  return <div className="bg-surface-cool rounded-sm p-space-3"><div className="text-label-sm text-on-surface-soft">{label}</div><div className="font-semibold mt-1 tabular-nums">{format(value, unit)}</div></div>;
}

export function AreaDetails({ industry, area }) {
  const { loading, rows, error } = useInsights(industry, [area]);
  const [salesGroup, setSalesGroup] = useState('age');
  const [salesMeasure, setSalesMeasure] = useState('amt');
  const [populationGroup, setPopulationGroup] = useState('age');
  const row = rows[area];
  if (loading || error) return <section className={panel}><h2 className="text-headline-md text-primary">상권 세부 실적</h2><p role={error ? 'alert' : 'status'} className="text-body-sm text-on-surface-soft mt-2">{error || '세부 실적을 불러오는 중입니다.'}</p></section>;
  return <>
    <section className={panel}>
      <div className="flex flex-wrap justify-between items-start gap-2"><div><h2 className="font-headline text-headline-md text-primary">매출 구성</h2><p className="text-body-sm text-on-surface-soft mt-1">{quarter} 실적 · 상권 내 선택 업종 전체</p></div><Tabs label="매출 단위" items={[["amt","매출액"],["cnt","매출 건수"]]} value={salesMeasure} onChange={setSalesMeasure}/></div>
      <div className="mt-4"><Tabs label="매출 구분" items={Object.entries(groups).map(([id, group]) => [id, group[0]])} value={salesGroup} onChange={setSalesGroup}/></div>
      <Bars source={row?.sales} group={salesGroup} suffix={`sales_${salesMeasure}`} unit={salesMeasure === 'amt' ? '원' : '건'}/>
      <p className="text-label-sm text-on-surface-soft mt-4">성별·연령별로 분류되지 않은 매출이 있어 항목별 합계가 전체와 다를 수 있습니다.</p>
    </section>
    <section className={panel}>
      <h2 className="font-headline text-headline-md text-primary">유동인구 구성</h2><p className="text-body-sm text-on-surface-soft mt-1">{quarter} 실적 · 상권 전체</p>
      <div className="mt-4"><Tabs label="유동인구 구분" items={Object.entries(groups).map(([id, group]) => [id, group[0]])} value={populationGroup} onChange={setPopulationGroup}/></div>
      <Bars source={row?.floating} group={populationGroup} suffix="floating_pop" unit="명"/>
      <p className="text-label-sm text-on-surface-soft mt-4">유동인구는 상권을 지나는 인구이며 선택 업종의 고객 수와 다릅니다.</p>
    </section>
    <section className={panel}>
      <h2 className="font-headline text-headline-md text-primary">주변 인구와 가구</h2><p className="text-body-sm text-on-surface-soft mt-1">{quarter} 실적 · 상권 전체</p>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-4"><Stat label="상주인구" value={row?.resident?.total_resident_pop} unit="명"/><Stat label="직장인구" value={row?.worker?.total_worker_pop} unit="명"/><Stat label="전체 가구" value={row?.resident?.total_household_cnt} unit="가구"/><Stat label="아파트 가구" value={row?.resident?.apt_household_cnt} unit="가구"/><Stat label="비아파트 가구" value={row?.resident?.non_apt_household_cnt} unit="가구"/></div>
      <div className="grid lg:grid-cols-2 gap-6 mt-5">{[['상주인구',row?.resident,'resident_pop'],['직장인구',row?.worker,'worker_pop']].map(([label,source,suffix])=><div key={label}><h3 className="text-title-lg text-primary">{label} 연령 구성</h3><Bars source={source} group="age" suffix={suffix} unit="명"/></div>)}</div>
    </section>
    <section className={panel}>
      <h2 className="font-headline text-headline-md text-primary">점포 현황</h2><p className="text-body-sm text-on-surface-soft mt-1">{quarter} 실적 · 상권 내 선택 업종 전체</p>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-4"><Stat label="전체 점포" value={row?.store?.total_store_cnt} unit="개"/><Stat label="개업" value={row?.store?.open_store_cnt} unit="개"/><Stat label="폐업" value={row?.store?.close_store_cnt} unit="개"/><Stat label="일반점포" value={row?.store?.general_store_cnt} unit="개"/><Stat label="프랜차이즈" value={row?.store?.franchise_store_cnt} unit="개"/></div>
    </section>
    <section className={panel}>
      <h2 className="font-headline text-headline-md text-primary">상권 내 시설</h2><p className="text-body-sm text-on-surface-soft mt-1">{quarter} 실적 · 상권 전체</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">{facilityGroups.map(([name, items]) => <div key={name} className="bg-surface-cool rounded-sm p-space-3"><h3 className="font-semibold text-primary">{name}</h3><div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 text-body-sm">{items.map(([label,key])=><span key={key}>{label} <strong>{format(row?.facility?.[key], '개')}</strong></span>)}</div></div>)}</div>
    </section>
  </>;
}

export function ComparisonInsights({ industry, areas }) {
  const { loading, rows, error } = useInsights(industry, areas.map(area => area.area_code));
  const metrics = [
    ['주말 매출 비중', row => { const total = row?.sales?.month_sales_amt, weekend = row?.sales?.weekend_sales_amt; return total != null && Number(total) > 0 && weekend != null ? `${(100 * Number(weekend) / Number(total)).toFixed(1)}%` : '자료 없음'; }, '선택 업종 · 전체 매출액 기준'],
    ['개업 점포 수', row => format(row?.store?.open_store_cnt, '개'), '선택 업종'],
    ['폐업 점포 수', row => format(row?.store?.close_store_cnt, '개'), '선택 업종'],
    ['상주인구', row => format(row?.resident?.total_resident_pop, '명'), '상권 전체'],
    ['직장인구', row => format(row?.worker?.total_worker_pop, '명'), '상권 전체'],
  ];
  return <section className={panel + ' overflow-x-auto'}><h2 className="font-headline text-headline-md text-primary">상권 실적 비교</h2><p className="text-body-sm text-on-surface-soft mt-1">{quarter} 실적 기준</p>{loading || error ? <p role={error ? 'alert' : 'status'} className="text-body-sm text-on-surface-soft mt-4">{error || '상권 실적을 불러오는 중입니다.'}</p> : <table className="w-full min-w-[720px] text-left border-collapse mt-4"><thead className="bg-surface-cool"><tr><th scope="col" className="p-space-3">비교 항목</th>{areas.map(area=><th scope="col" key={area.area_code} className="p-space-3 min-w-[180px] text-primary">{area.area_name}</th>)}</tr></thead><tbody>{metrics.map(([label, get, scope])=><tr key={label} className="border-t border-hairline"><th scope="row" className="bg-surface-cool p-space-3 text-body-sm">{label}<span className="block text-label-sm text-on-surface-soft">{scope}</span></th>{areas.map(area=><td key={area.area_code} className="p-space-3 tabular-nums">{get(rows[area.area_code])}</td>)}</tr>)}</tbody></table>}</section>;
}
