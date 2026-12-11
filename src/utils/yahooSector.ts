// 영어 섹터 이름의 한글 표기. 일본·미국 거래소 칸(야후파이낸스)의 대분류가 쓴다.
// 섹터는 11개로 정해져 있고(일본·미국 모두 야후 이름), 표에 없는 이름은 미분류로 둔다.
const YAHOO_SECTOR_KO: Readonly<Record<string, string>> = {
  'Basic Materials': '소재',
  'Communication Services': '통신·미디어',
  'Consumer Cyclical': '경기 소비재',
  'Consumer Defensive': '필수 소비재',
  Energy: '에너지',
  'Financial Services': '금융',
  Healthcare: '헬스케어',
  Industrials: '산업재',
  'Real Estate': '부동산',
  Technology: '기술',
  Utilities: '유틸리티',
}

// 일본·미국 거래소 칸의 대분류 — 종목의 섹터를 한글 업종 목록과 종목별 분류로 바꾼다.
// 번호는 표의 순서로 정한다. 제외 그룹·태그가 번호로 저장되므로 표의 순서를 바꾸지 않는다. 목록에 없는 새 종목은 미분류로 보인다.
const SECTOR_NAMES = [...new Set(Object.values(YAHOO_SECTOR_KO)), '미분류']

export function sectorTaxonomyOf(stocks: readonly { code: string; sector: string }[]) {
  return {
    categories: SECTOR_NAMES.map((name, index) => ({ id: index + 1, parentId: null, name })),
    classifications: Object.fromEntries(stocks.map(stock => [stock.code, { sector: YAHOO_SECTOR_KO[stock.sector] ?? '미분류', industry: null, subIndustry: null }])),
  }
}
