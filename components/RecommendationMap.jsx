'use client';

import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import seoulBoundary from '../public/seoul-boundary.json';

const colors = ['#006341', '#82b95b', '#e4ba43', '#929b98'];

export default function RecommendationMap({ rows, focusRequest }) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const fittedRef = useRef('');
  const [boundaries, setBoundaries] = useState(null);
  const [error, setError] = useState(false);
  const [focusError, setFocusError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/area-boundaries.json', { signal: ctrl.signal }).then(r => {
      if (!r.ok) throw Error('boundaries unavailable');
      return r.json();
    }).then(setBoundaries).catch(e => { if (e.name !== 'AbortError') setError(true); });
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    let cancelled = false;
    import('leaflet').then(L => {
      if (cancelled || !container.current) return;
      const seoulRing = seoulBoundary.coordinates[0].map(([lng, lat]) => [lat, lng]);
      const map = L.map(container.current, { scrollWheelZoom: true, minZoom: 3, attributionControl: false }).setView([37.5665, 126.978], 11);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.createPane('outsideSeoul');
      map.getPane('outsideSeoul').style.zIndex = '350';
      map.getPane('outsideSeoul').style.pointerEvents = 'none';
      const worldRing = [[-85, -180], [-85, 180], [85, 180], [85, -180]];
      L.polygon([worldRing, seoulRing], { pane: 'outsideSeoul', stroke: false, fillColor: '#273b33', fillOpacity: .22, interactive: false }).addTo(map);
      L.polyline(seoulRing, { pane: 'outsideSeoul', color: '#ffffff', opacity: .9, weight: 5, interactive: false }).addTo(map);
      L.polyline(seoulRing, { pane: 'outsideSeoul', color: '#155c40', opacity: .95, weight: 2.5, interactive: false }).addTo(map);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      setMapReady(true);
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; layerRef.current = null; };
  }, []);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = event => { if (event.key === 'Escape') setFullscreen(false); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [fullscreen]);

  useEffect(() => {
    if (!mapReady || !container.current) return;
    const observer = new ResizeObserver(() => mapRef.current?.invalidateSize({ pan: false }));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [mapReady]);

  const toggleFullscreen = () => setFullscreen(value => !value);

  useEffect(() => {
    if (!boundaries || !mapReady || !mapRef.current || !layerRef.current) return;
    let cancelled = false;
    import('leaflet').then(L => {
      if (cancelled || !layerRef.current || !mapRef.current) return;
      const layer = layerRef.current;
      layer.clearLayers();
      const bounds = L.latLngBounds([]);
      rows.forEach(row => {
        const geometry = boundaries[row.area_code];
        if (!geometry) return;
        const rank = row.recommendationRank;
        const color = colors[rank <= Math.ceil(rows.length * .1) ? 0 : rank <= Math.ceil(rows.length * .3) ? 1 : rank <= Math.ceil(rows.length * .6) ? 2 : 3];
        const label = document.createElement('span');
        label.textContent = `${row.area_name} · 추천 ${row.recommendationRank}위 · ${row.totalScore.toFixed(1)}점`;
        const polygon = L.geoJSON(geometry, { style: { color, weight: 1.5, fillColor: color, fillOpacity: .48 } });
        polygon.bindPopup(label).addTo(layer);
        bounds.extend(polygon.getBounds());
      });
      const candidateKey = rows.map(row => row.area_code).sort().join(',');
      if (bounds.isValid() && candidateKey !== fittedRef.current) {
        mapRef.current.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
        fittedRef.current = candidateKey;
      }
    });
    return () => { cancelled = true; };
  }, [boundaries, mapReady, rows]);

  useEffect(() => {
    if (!focusRequest || !boundaries || !mapReady || !mapRef.current) return;
    const row = rows.find(item => item.area_code === focusRequest.code);
    const geometry = boundaries[focusRequest.code];
    if (!row || !geometry) {
      setFocusError('선택한 상권의 경계 정보가 없어 지도에 표시할 수 없습니다.');
      return;
    }
    setFocusError('');
    let cancelled = false;
    import('leaflet').then(L => {
      if (cancelled || !mapRef.current) return;
      const bounds = L.geoJSON(geometry).getBounds();
      if (!bounds.isValid()) return;
      const label = document.createElement('span');
      label.textContent = `${row.area_name} · 추천 ${row.recommendationRank}위 · ${row.totalScore.toFixed(1)}점`;
      mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
      L.popup().setLatLng(bounds.getCenter()).setContent(label).openOn(mapRef.current);
    });
    return () => { cancelled = true; };
  }, [focusRequest, boundaries, mapReady]);

  const missing = boundaries ? rows.filter(row => !boundaries[row.area_code]).length : 0;
  return <section id="recommendation-map" className={'recommendation-map-panel scroll-mt-24 bg-surface-card rounded-md p-space-4 shadow-sm' + (fullscreen ? ' is-expanded' : '')}>
    <div className="flex items-center justify-between gap-space-2"><h2 className="font-headline text-headline-md text-primary">추천 상권 지도</h2><button type="button" onClick={toggleFullscreen} className="rounded-pill border border-primary-accent px-3 py-1.5 text-label-sm font-label text-primary-accent hover:bg-green-light/40">{fullscreen ? '전체화면 닫기' : '전체화면 보기'}</button></div>
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-body-sm mt-space-2 mb-space-3" aria-label="추천 순위 색상 범례">
      {['상위 10%', '10~30%', '30~60%', '나머지'].map((label, i) => <span key={label}><span aria-hidden="true" style={{ color: colors[i] }}>●</span> {label}</span>)}
    </div>
    <div ref={container} className="recommendation-map-canvas rounded-sm bg-surface-cool" aria-label="추천 상권 지도" />
    {error && <p role="alert" className="text-body-sm mt-space-2">지도 정보를 불러오지 못했습니다. 목록에서 후보를 확인해 주세요.</p>}
    {focusError && <p role="status" className="text-body-sm mt-space-2">{focusError}</p>}
    {!!missing && <p className="text-body-sm text-on-surface-soft mt-space-2">경계 정보가 없는 상권 {missing}개는 목록에서 확인할 수 있습니다.</p>}
    <p className="text-label-sm text-on-surface-soft mt-space-2">서울시·상권 경계: 서울 열린데이터광장 (2023년 공개 파일) · 지도: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap 기여자</a> · 색상은 현재 창업성향의 추천 순위 기준</p>
  </section>;
}
