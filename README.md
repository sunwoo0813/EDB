# 서울상권 인사이트

Node.js 18.18 이상에서 프로젝트 폴더의 터미널을 열고 실행합니다.

```bash
npm install
npm run dev
```

브라우저에서 http://localhost:3000 에 접속합니다. 배포용 빌드는 `npm run build`, 빌드 후 실행은 `npm start`를 사용합니다.

화면은 Next.js 서버를 통해 PostgreSQL의 상권·업종 및 예측 데이터를 조회하도록 구성되어 있습니다. 데이터베이스 연결 정보가 설정되기 전에는 조회할 수 없습니다. `.env.example`을 참고해 `.env.local`에 서버 전용 읽기 계정의 `DATABASE_URL`을 설정합니다. 연결 정보는 브라우저에 전달하거나 저장소에 커밋하지 마세요. 서버는 PostgreSQL 연결에 TLS 인증서 검증을 사용합니다.

예측은 2026년 3분기, 이전 실적은 2026년 2분기 기준입니다. 매출은 각 분기 3개월의 합계이며, 선택 업종의 상권 전체 금액으로 개별 점포의 수익이 아닙니다. 상권 비교 조건은 브라우저에 저장됩니다.

추천은 선택 조건과 최소 요건을 충족한 후보를 대상으로 다섯 지표의 상대 순위를 점수화하고 창업 성향별 고정 가중치를 적용합니다. 안정 점수에는 예측 분기와 직전 16개 실적 분기의 매출이 사용되므로, 서버 전용 읽기 계정에 해당 분기의 `sales` 읽기 정책이 필요합니다. 예측 분기를 변경할 때는 이 정책도 함께 갱신해야 합니다. 점수 계산 검증은 `node --test tests/recommendations.test.mjs`로 실행합니다.

지도 경계는 [서울시 상권분석서비스(영역-상권)](https://data.seoul.go.kr/dataList/OA-15560/S/1/datasetView.do)의 2023년 공개 공간 파일을 EPSG:5181에서 WGS84로 변환한 `public/area-boundaries.json`을 사용합니다. 상권코드로 연결하며 지도 배경은 OpenStreetMap입니다. 공개 경계 파일과 예측 데이터의 기준 시점은 다를 수 있습니다. 원본 ZIP을 갱신할 때 `python scripts/convert_area_boundaries.py <파일경로>`로 변환할 수 있습니다.

서울 외 지역에 음영을 적용하는 경계는 [서울시 상권분석서비스(영역-서울시)](https://data.seoul.go.kr/dataList/OA-22162/S/1/datasetView.do)의 2023년 공개 공간 파일을 변환한 `public/seoul-boundary.json`을 사용합니다. 원본 ZIP은 `python scripts/convert_seoul_boundary.py <파일경로>`로 변환할 수 있습니다.
