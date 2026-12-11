import type { MarketValueTierItem } from '@/types/api'
import type { CurrencyUnit } from './currencyUnit.ts'

// 일본·미국 지도의 시가총액 범위 눈금(현지 통화 금액, 오름차순). 한국처럼 소형주·중형주 같은 이름은 붙이지 않는다 —
// 닛케이225·S&P500은 원래 상위 종목만 모은 목록이라 대·중·소로 나누면 어색해서, 눈금마다 금액만 보여 준다.
// 첫 눈금 0은 "하한 없음"이다.
export const SNAPSHOT_MARKET_VALUE_THRESHOLDS: Record<Exclude<CurrencyUnit, '원'>, readonly number[]> = {
  // 한 칸 옮길 때마다 종목 수가 확실히 달라지게 잡았다(2026-12-11 사용자 결정). 마지막 칸은 초대형주만 남기거나 뺄 때 쓴다.
  JPY: [0, 1e12, 2e12, 5e12, 20e12], // 1조, 2조, 5조, 20조
  USD: [0, 50e9, 100e9, 200e9, 1e12], // 500억, 1,000억, 2,000억, 1조
  TWD: [0, 10e9, 20e9, 50e9, 100e9, 300e9, 10e12], // 전 종목이라 칸이 더 많다: 100억, 200억, 500억, 1,000억, 3,000억, 10조
}

// 처음 보이는 하한. 대만은 전 종목이라 작은 종목을 덜고 시작하고, 지수 종목만 다루는 일본·미국은 전체다.
export const SNAPSHOT_MARKET_VALUE_DEFAULT_MIN: Record<Exclude<CurrencyUnit, '원'>, number> = { JPY: 0, USD: 0, TWD: 20e9 }

// 슬라이더가 쓰는 눈금 목록. 이름(label)은 비워 두어 눈금 아래 구간 이름이 나오지 않게 한다.
export function snapshotMarketValueSteps(unit: CurrencyUnit): MarketValueTierItem[] {
  if (unit === '원') return []
  return SNAPSHOT_MARKET_VALUE_THRESHOLDS[unit].map((thresholdValue, index) => ({ id: -index - 1, label: '', thresholdValue, isExcludedByDefault: false }))
}
