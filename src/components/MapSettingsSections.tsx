import type { ReactNode } from 'react'
import { SettingsStockChangeSection } from '@/components/settings/StockCompositionSections'
import { SettingsStockChartSection, SettingsStockMoveSection, SettingsStockPopupSection } from '@/components/settings/CommonSections'
import type { StockChartTrigger } from '@/hooks/useStockChart'
import type { StockChangeSectionState } from '@/markets/stockChangeFilter'
import { appAlert } from '@/utils/appDialogBus'

// 종목 구성 탭의 3번 — 종목 등락 방향(그룹 등락 방향은 2026-12-09 사용자 결정으로 삭제). 값은 저장하지 않는다(모드마다 이 탭의 메모리에만 둔다).
// 한국·일본·미국 지도가 같이 쓴다. 바꾸면 지도를 처음으로 되돌린다(onAfterChange).
export function MapChangeFilterSections({ onAfterChange, ...state }: StockChangeSectionState & { onAfterChange: () => void }): ReactNode {
  const after = <T,>(change: (value: T) => void) => (value: T) => {
    change(value)
    onAfterChange()
  }
  return (
    <div className="settings-section-plain-items">
      <SettingsStockChangeSection
        {...state}
        onToggle={() => {
          state.onToggle()
          onAfterChange()
        }}
        onChangeDirection={after(state.onChangeDirection)}
        onChangeBasis={after(state.onChangeBasis)}
      />
    </div>
  )
}

// 공통 설정 탭 — 종목 정보, 종목 차트, 종목 이동. 종목 이동을 켜면 저장되지 않는다고 알려 준다.
export function MapExperimentSections({
  stockPopupOnHover,
  onChangeStockPopupOnHover,
  stockChartTrigger,
  onChangeStockChartTrigger,
  stockMoveEnabled,
  onChangeStockMoveEnabled,
}: {
  stockPopupOnHover: boolean
  onChangeStockPopupOnHover: (onHover: boolean) => void
  stockChartTrigger: StockChartTrigger
  onChangeStockChartTrigger: (trigger: StockChartTrigger) => void
  stockMoveEnabled: boolean
  onChangeStockMoveEnabled: (enabled: boolean) => void
}): ReactNode {
  return (
    // 공통 설정 탭에서 색상 두 항목 뒤에 이어진다 — 번호는 탭 번호(settings-section)를 이어서 3), 4), 5)로 매긴다.
    <div className="settings-plain-content settings-section-plain-items">
      <SettingsStockPopupSection stockPopupOnHover={stockPopupOnHover} onChangeStockPopupOnHover={onChangeStockPopupOnHover} />
      <SettingsStockChartSection trigger={stockChartTrigger} onChangeTrigger={onChangeStockChartTrigger} rightClickDisabled={stockPopupOnHover} />
      <SettingsStockMoveSection
        enabled={stockMoveEnabled}
        onChange={enabled => {
          onChangeStockMoveEnabled(enabled)
          if (enabled) void appAlert('종목 이동 기능은 저장되지 않습니다.\n임시로 살펴보시고 STOCK 페이지를 이용바랍니다.', { title: '종목 이동' })
        }}
      />
    </div>
  )
}
