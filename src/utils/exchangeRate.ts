import { toSnapshotDateLabel, toSnapshotTimeOnlyLabel } from './format.ts'

// 해외 화폐의 원화 환율. 서버가 매시 야후에서 받아 두고, 받지 못했으면 화면의 고정값을 쓴다.
export type ExchangeRate = { krwRate: number; rateTime: string }

export type CurrencyUnit = { suffix: string; rateUnit: number; fallbackKrwRate: number }

// 계산에 쓸 환율과 원화 칸 머리글 툴팁. 한국 시가총액 툴팁과 같은 시각 양식을 첫 줄에 둔다.
// 예: "2026-12-05 (토) 07:29\n1 USD 당 1,318원", 못 받았으면 "100 JPY 당 820원 (고정값)".
export function krwRateOf(unit: CurrencyUnit, rate: ExchangeRate | undefined): { krwRate: number; rateNote: string } {
  const krwRate = rate?.krwRate ?? unit.fallbackKrwRate
  const perUnit = `${unit.rateUnit} ${unit.suffix} 당 ${Math.round(krwRate * unit.rateUnit).toLocaleString('ko-KR')}원`
  if (!rate) return { krwRate, rateNote: `${perUnit} (고정값)` }
  // 서버 시각(UTC)을 한국 시각 문자열로 바꿔 한국 툴팁과 같은 함수로 적는다.
  const kst = new Date(rate.rateTime).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).replace(' ', 'T')
  return { krwRate, rateNote: `${toSnapshotDateLabel(kst)} ${toSnapshotTimeOnlyLabel(kst)}\n${perUnit}` }
}
