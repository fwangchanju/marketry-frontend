// 화면에 보이는 화폐 단위. 해외는 국제 화폐 기호를 금액 뒤에 한 칸 띄워 쓴다(1,000 TWD, 2026-12-10 사용자 결정).
export type CurrencyUnit = '원' | 'JPY' | 'USD' | 'TWD'

// 시가총액 뒤의 단위. 원은 붙이지 않는다(한국 화면은 단위를 따로 안내한다).
export const currencySuffix = (unit: CurrencyUnit): string => (unit === '원' ? '' : ` ${unit}`)

// 단위를 제목·머리글에 한 번만 적는 곳(시가총액 범위·STOCK 표)의 이름. 숫자에는 붙이지 않는다(2026-12-11 사용자 결정).
export const currencyCode = (unit: CurrencyUnit): string => (unit === '원' ? 'KRW' : unit)

// 가격 뒤의 단위. 원은 붙여 쓴다(1,000원).
export const priceSuffix = (unit: CurrencyUnit): string => (unit === '원' ? '원' : ` ${unit}`)

/** 종목 가격 숫자(단위 없이). 달러는 센트까지 두 자리로 맞춘다 — 279.2 → 279.20 (2026-12-26 사용자 결정). */
export const priceNumber = (value: number, unit: CurrencyUnit): string =>
  value.toLocaleString('ko-KR', unit === 'USD' ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : undefined)
