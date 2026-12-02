// Keep the forecast period in one place for both the API and the detail chart.
export const FORECAST_QUARTER = '20263';

export function previousQuarters(quarter, count = 4) {
  const year = Number(quarter.slice(0, 4));
  const index = year * 4 + Number(quarter.slice(4)) - 1;
  return Array.from({ length: count }, (_, i) => {
    const value = index - count + i;
    return `${Math.floor(value / 4)}${value % 4 + 1}`;
  });
}

export const quarterLabel = quarter => `${quarter.slice(0, 4)}년 ${quarter.slice(4)}분기`;
