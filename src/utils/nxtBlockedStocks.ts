// 키움 투자 유의 구분 값 → 팝업 괄호 안 사유(거래소 공식 이름). 2026-12-08 운영 값을 몇 종목 대조해 정했다(4도 관리종목으로 확인됨).
// 뜻을 모르는 새 값은 사유 없이 이름만 쓴다. 뜻이 틀렸으면 이 표만 고친다.
const ORDER_WARNING_LABELS: Record<string, string> = {
  '1': '거래정지',
  '2': '관리종목',
  '3': '단기과열',
  '4': '관리종목',
  '5': '투자경고',
}

// 이름을 쓰는 최대 종목 수. 나머지는 "외 N종목"으로 줄인다.
const MAX_NAMED_STOCKS = 3

export interface NxtBlockedStockLike {
  stockName: string
  orderWarning: string
}

/** NXT 팝업의 'NXT 불가' 줄 문구. 막힌 종목이 없으면 null이다. */
export function formatNxtBlockedLine(stocks: readonly NxtBlockedStockLike[]): string | null {
  if (stocks.length === 0) return null
  const named = stocks.slice(0, MAX_NAMED_STOCKS).map(stock => {
    const label = ORDER_WARNING_LABELS[stock.orderWarning]
    return label ? `${stock.stockName}[${label}]` : stock.stockName
  })
  const rest = stocks.length - named.length
  // 회색 보충 줄은 괄호로 감싸는 양식이라, 안쪽 사유는 겹치지 않게 대괄호로 쓴다.
  return `(NXT 불가: ${named.join(', ')}${rest > 0 ? ` 외 ${rest}종목` : ''})`
}
