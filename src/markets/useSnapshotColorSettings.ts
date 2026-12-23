import { useColorScaleSettings } from '@/hooks/useColorScaleSettings'
import { buildMarketColors } from '@/markets/marketColors'
import type { SnapshotTaxonomy } from '@/markets/useSnapshotTaxonomy'
import type { DraftScope } from '@/utils/settingsDraft'

const COLOR_PROFILE = { MARKETRY: 'marketry', KRX: 'exchange', MINE: 'mine' } as const

// 일본·미국 화면(지도·그래프·SUMMARY·MOBILE)의 색상 설정. 한국과 같은 훅과 같은 묶음 함수(buildMarketColors)를 쓴다.
// MARKETRY 모드는 기본 색을 쓰고 설정창 항목이 잠긴다. 내 기준 모드의 색은 한국 내 기준과 같은 값을 공유한다(2026-11-19 사용자 결정).
// participantScope는 설정창 상단 저장·되돌리기가 이 색을 어느 범위 변경으로 셀지 정한다(지도·그래프는 시장 범위 'japan'·'usa', SUMMARY는 내 기준 범위 'mine').
export function useSnapshotColorSettings({ taxonomy, participantScope }: { taxonomy: SnapshotTaxonomy; participantScope: DraftScope }) {
  const color = useColorScaleSettings({ settingsProfile: COLOR_PROFILE[taxonomy], participantScope })
  return buildMarketColors(color, taxonomy === 'MINE')
}
