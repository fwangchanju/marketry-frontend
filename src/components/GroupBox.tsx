import { useMemo, type CSSProperties, type MouseEvent } from 'react'
import { LinkIcon } from '@/components/icons/AppIcons'
import { toPctSignedGrouped } from '@/utils/format'
import { isLightColor, resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import { useHeatmapLabelZoom } from '@/utils/heatmapLabelZoom'
import { MAX_SCALE } from '@/utils/mapZoom'
import { LABEL_LINE_HEIGHT, fitStockLabelForZoom, pickZoomedLabel, stockFitBaseFontPx, useFontsVersion } from '@/utils/stockLabelFit'

// MAP 그룹 보기의 맨 안쪽 그룹 한 칸. 색·글자 맞춤·확대 때 숨은 이름이 나타나는 규칙·마우스 올림 모양은 종목 박스(StockBox)와 같다.
export default function GroupBox({ name, changeRate, width, height, decimalPlaces, colorScale, isPinned, linkColor, onSelect, onOpenPopup }: {
  name: string
  changeRate: number | null
  width: number
  height: number
  decimalPlaces: number
  colorScale: ColorScaleConfig
  isPinned: boolean
  linkColor?: string
  // 실제 그룹이 아닌 칸(나머지)은 누를 수 없다.
  onSelect?: () => void
  onOpenPopup: () => void
}) {
  const zoom = useHeatmapLabelZoom()
  const fontsVersion = useFontsVersion()
  const rateText = changeRate === null ? '-' : toPctSignedGrouped(changeRate, decimalPlaces)
  const fits = useMemo(
    () => fitStockLabelForZoom({ name, rateText, width, height, baseFont: stockFitBaseFontPx(width, height, true), wantName: true, wantRate: true, market: 'group' }, MAX_SCALE),
    // fontsVersion은 글꼴이 늦게 로드돼 글자 폭이 달라졌을 때 다시 계산하려는 값이다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, rateText, width, height, fontsVersion],
  )
  const fit = pickZoomedLabel(fits, zoom)
  const backgroundColor = resolveHeatmapColor(changeRate ?? 0, colorScale)
  return (
    <button
      type="button"
      data-group-box
      aria-label={`${name} ${rateText}`}
      aria-disabled={onSelect ? undefined : true}
      onMouseDown={(e: MouseEvent) => { if (e.button === 2) e.preventDefault() }}
      onClick={e => {
        e.currentTarget.blur()
        onSelect?.()
      }}
      onContextMenu={e => {
        e.preventDefault()
        e.stopPropagation()
        onOpenPopup()
      }}
      style={{
        backgroundColor,
        color: isLightColor(backgroundColor) ? 'var(--ui-surface)' : undefined,
        '--heatmap-base-color': backgroundColor,
        borderWidth: zoom === 1 ? undefined : 1 / zoom,
      } as CSSProperties}
      className={`heatmap-stock absolute inset-0 flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-none border border-ui-background/35 p-0 text-white ${onSelect ? 'cursor-pointer' : 'cursor-default'} ${isPinned ? 'is-pinned' : ''}`}
    >
      {linkColor && <LinkIcon data-capture-ignore aria-hidden="true" strokeWidth={2.4} className="absolute left-1 top-1 h-3.5 w-3.5" style={{ color: linkColor }} />}
      {fit.nameLines && (
        <span className="w-full px-1 text-center" style={{ fontSize: fit.nameSize, lineHeight: LABEL_LINE_HEIGHT, paddingInline: zoom === 1 ? undefined : 4 / zoom }}>
          {fit.nameLines.map((line, index) => <span key={`${index}:${line}`} className="block whitespace-nowrap">{line}</span>)}
        </span>
      )}
      {fit.rateSize !== null && <span className="tabular-nums text-center" style={{ fontSize: fit.rateSize, lineHeight: LABEL_LINE_HEIGHT }}>{rateText}</span>}
    </button>
  )
}
