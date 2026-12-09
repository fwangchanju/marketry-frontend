import type { useColorScaleSettings } from '@/hooks/useColorScaleSettings'
import type { MarketColors } from './marketContract'

type ColorScaleSettings = ReturnType<typeof useColorScaleSettings>

const noop = () => {}

// 등락률 색상·강조 색상을 화면에 넘기는 모양으로 묶는다. 한국·일본·미국이 이 함수 하나를 쓴다(2026-12-09).
// 색 값은 useColorScaleSettings가 모드에 맞게 정한다(MARKETRY·거래소는 기본 색, 내 기준은 저장한 색). 고칠 수 있는 건 내 기준뿐이다.
export function buildMarketColors(color: ColorScaleSettings, editable: boolean): MarketColors {
  return {
    colorScale: color.colorScale,
    strongIndustryColor: color.strongIndustryColor,
    legendSwatches: color.legendSwatches,
    scaleSection: {
      isCustom: editable,
      colorScaleDraft: color.colorScaleDraft,
      colorCustomOn: color.colorCustomOn,
      onChangeColorCustomOn: color.onChangeColorCustomOn,
      onResetColorScale: color.onResetColorScale,
      isResettingColorScale: color.isResettingColorScale,
      colorEditorProps: color.colorEditorPanelProps,
      fixed: !editable,
    },
    strongSection: { color: color.strongIndustryColor, onChange: editable ? color.setStrongIndustryColor : noop, fixed: !editable },
  }
}
