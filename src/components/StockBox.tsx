import { useMemo, type CSSProperties } from 'react'
import type { PopupContent } from './Popup'
import type { HeatmapItem } from '@/types/api'
import { toJoEok, toPctSignedGrouped } from '@/utils/format'
import { isLightColor, resolveHeatmapColor, type ColorScaleConfig } from '@/utils/heatmapColorScale'
import type { StockLabelMode } from '@/utils/heatmapTypes'
import { LABEL_LINE_HEIGHT, fitStockLabelForZoom, pickZoomedLabel, stockFitBaseFontPx, useFontsVersion } from '@/utils/stockLabelFit'
import { currencySuffix, priceNumber, priceSuffix, type CurrencyUnit } from '@/utils/currencyUnit'
import { useHeatmapLabelZoom } from '@/utils/heatmapLabelZoom'
import { useIsHeatmapFocused } from '@/utils/heatmapFocus'
import { withAdrLabel } from '@/utils/adrLabel'
import { MAX_SCALE } from '@/utils/mapZoom'

interface Props {
  item: HeatmapItem
  x: number
  y: number
  width: number
  height: number
  // 이 박스가 전체 히트맵 컨테이너 넓이에서 차지하는 비중(%) — useHeatmapLayout에서 계산.
  areaPercent: number
  // 이 비중 미만이면 종목명/등락률을 아예 표시하지 않는다(설정 사이드바의 슬라이더로 조절).
  labelMinAreaPercent: number
  // 박스에 종목명만/등락률만/둘 다 보여줄지(설정 사이드바의 "종목 박스 표시 내용" 슬라이더) — 위 넓이
  // 기준을 넘어 실제로 보여줄 때(showLabel=true)만 적용된다. 툴팁 내용에는 영향 없음.
  stockLabelMode: StockLabelMode
  // 등락률(%) 표시 소수점 자릿수(설정 사이드바의 "소수점 아래 표시" 슬라이더).
  decimalPlaces: number
  currencyUnit?: CurrencyUnit
  // 박스 색칠은 이 설정 하나로만 결정된다(resolveHeatmapColor) — 범례 바(MapScreen)도
  // 같은 설정 + 같은 함수를 거치므로 두 화면이 항상 수학적으로 일치한다.
  colorScale: ColorScaleConfig
  onOpenPopup: (content: PopupContent, target: HTMLElement) => void
  // 커서 이동 방식일 때 박스를 벗어나면 그 박스의 팝업을 닫는다(targetKey가 같은 팝업만).
  onClosePopup: (targetKey: string) => void
  // true면 우클릭 대신 커서를 박스 위로 옮길 때 팝업을 띄운다(설정 사이드바의 "종목 정보 팝업").
  stockPopupOnHover: boolean
  // 지금 팝업이 떠 있는 섹터/종목의 식별 키(sectorPath/stockPath 기반) — 이 종목의 키와 일치하면
  // 이 박스의 hover 모양(2px 테두리 + 흰 오버레이, index.css)을 "고정(pinned)"으로 계속 보여준다.
  highlightedKey: string | null
  // 이 박스를 담고 있는 섹터의 전체 경로(SectorBox.sectorPath) — stockCode만으로는
  // 같은 종목이 트리 여러 자리에 나타날 가능성을 배제할 수 없어, 종목 키도 경로로 유일하게 만든다.
  ancestorPath: string
}

export default function StockBox({
  item,
  x,
  y,
  width,
  height,
  areaPercent,
  labelMinAreaPercent,
  stockLabelMode,
  decimalPlaces,
  currencyUnit = '원',
  colorScale,
  onOpenPopup,
  onClosePopup,
  stockPopupOnHover,
  highlightedKey,
  ancestorPath,
}: Props) {
  // 글자는 박스 크기에 맞춘다(utils/stockLabelFit.ts) — 종목명은 한 줄에 들어가면 그대로, 안 들어가면 두 줄로 나누고, 그래도 안 되면 글자를 9px까지 줄이고,
  // 그래도 안 되면 종목명을 감추고 등락률만 보여 준다. 말줄임표나 잘린 글자는 만들지 않는다. 종목명만 고른 경우에 이름이 안 들어가면 아무것도 그리지 않는다.
  const wantName = stockLabelMode !== 'rateOnly'
  const wantRate = stockLabelMode !== 'nameOnly'
  // 종목 지도를 지도 자체로 확대하면(HeatmapZoom, MOBILE·PC) finviz처럼 글자는 다시 맞추지 않고 박스와 함께 그대로 커진다
  // (2026-12-06 사용자 결정: 창 크기를 안 바꾸면 박스·글자 크기는 변하지 않게). 글자 크기는 1배 박스 크기만으로 정해지고,
  // 숨어 있던 이름은 최대 배율 기준으로 미리 맞춰 둔 크기로, 화면에서 MIN_FONT 이상이 되는 순간 나타난다(pickZoomedLabel).
  // 이름만 보이던 박스에 등락률이 새로 들어가면 그때만 이름이 한 번 작아지거나 두 줄이 될 수 있다(finviz와 같음). 테두리만 화면 1px로 유지한다.
  const zoom = useHeatmapLabelZoom()
  const isFocused = useIsHeatmapFocused(item.stockCode)
  const fontSize = stockFitBaseFontPx(width, height, wantRate)
  const fontsVersion = useFontsVersion()
  const name = item.alias ?? item.stockName
  const rateText = toPctSignedGrouped(item.changeRate, decimalPlaces)
  const fits = useMemo(
    () => fitStockLabelForZoom({ name, rateText, width, height, baseFont: fontSize, wantName, wantRate, market: currencyUnit === 'JPY' ? 'japan' : currencyUnit === 'USD' ? 'usa' : currencyUnit === 'TWD' ? 'taiwan' : 'korea' }, MAX_SCALE),
    // fontsVersion은 글꼴이 늦게 로드돼 글자 폭이 달라졌을 때 다시 계산하려는 값이다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, rateText, width, height, fontSize, wantName, wantRate, currencyUnit, fontsVersion],
  )
  const fit = pickZoomedLabel(fits, zoom)
  const showLabel = stockLabelMode !== 'off' && areaPercent * zoom * zoom >= labelMinAreaPercent && (fit.nameLines !== null || fit.rateSize !== null)
  const backgroundColor = resolveHeatmapColor(item.changeRate, colorScale)
  const stockKey = `stock:${ancestorPath}\u0000${item.stockCode}`
  // 팝업이 이 종목을 대상으로 떠 있는 동안 hover 모양을 고정해서 보여준다(index.css의 .is-pinned).
  const isPinned = highlightedKey === stockKey
  const openStockPopup = (target: HTMLElement, tooltip = false, pointer?: { x: number; y: number }) => {
    onOpenPopup({
      title: withAdrLabel(item.stockName, item.isAdr),
      rows: [
        `등락률: ${toPctSignedGrouped(item.changeRate, decimalPlaces)}`,
        // 기간 등락률에서는 시작일의 기준가와 종료일의 종가(장중이면 현재가)를 보여 준다.
        `${item.rangeLabels?.end ?? '현재가'}: ${priceNumber(item.currentPrice, currencyUnit)}${priceSuffix(currencyUnit)}`,
        `${item.rangeLabels?.base ?? '전일종가'}: ${priceNumber(item.lastPrice, currencyUnit)}${priceSuffix(currencyUnit)}`,
        `시가총액: ${toJoEok((item.currentMarketValue ?? item.totalMarketValue) / 100_000_000)}${currencySuffix(currencyUnit)}`,
      ],
      chartStock: { code: item.stockCode, name: item.stockName },
      prices: { current: item.currentPrice, last: item.lastPrice },
      changeRate: item.changeRate,
      targetKey: stockKey,
      tooltip,
      pointer,
    }, target)
  }
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width,
        height,
        backgroundColor,
        // 상한가·하한가 부근의 포인트 색처럼 밝은 배경에서는 흰 글자가 안 읽혀 어두운 글자를 쓴다.
        color: isLightColor(backgroundColor) ? 'var(--ui-surface)' : undefined,
        '--heatmap-base-color': backgroundColor,
        borderWidth: zoom === 1 ? undefined : 1 / zoom,
        // 종목 검색에서 고른 종목은 확대 배율과 상관없이 화면 3px 흰 외곽선을 안쪽에 두른다.
        outline: isFocused ? `${3 / zoom}px solid var(--ui-white)` : undefined,
        outlineOffset: isFocused ? -3 / zoom : undefined,
      } as CSSProperties}
      data-stock-code={item.stockCode}
      data-stock-name={name}
      data-stock-full-name={item.stockName}
      onContextMenu={e => {
        e.preventDefault()
        e.stopPropagation()
        if (stockPopupOnHover) return
        openStockPopup(e.currentTarget)
      }}
      onPointerEnter={stockPopupOnHover ? e => openStockPopup(e.currentTarget, true, { x: e.clientX, y: e.clientY }) : undefined}
      onPointerLeave={stockPopupOnHover ? () => onClosePopup(stockKey) : undefined}
      className={`heatmap-stock flex flex-col items-center justify-center overflow-hidden border border-ui-background/35 text-white ${isPinned ? 'is-pinned' : ''}`}
    >
      {showLabel && (
        <>
          {fit.nameLines && (
            // 확대 중에는 양옆 여백을 테두리처럼 화면 4px로 유지한다(2026-12-06 사용자 결정). 1배 글자는 그대로이고 숨은 이름은 그만큼 크게 맞춘다(fitStockLabelForZoom).
            <span className="w-full px-1 text-center" style={{ fontSize: fit.nameSize, lineHeight: LABEL_LINE_HEIGHT, paddingInline: zoom === 1 ? undefined : 4 / zoom }}>
              {fit.nameLines.map((line, lineIndex) => (
                // 이름이 여러 줄로 나뉠 때 같은 글자의 줄이 둘일 수 있어(예: "토" "토") 순번까지 키에 넣는다.
                <span key={`${lineIndex}:${line}`} className="block whitespace-nowrap">{line}</span>
              ))}
            </span>
          )}
          {fit.rateSize !== null && (
            <span className="tabular-nums text-center" style={{ fontSize: fit.rateSize, lineHeight: LABEL_LINE_HEIGHT }}>
              {rateText}
            </span>
          )}
        </>
      )}

    </div>
  )
}
