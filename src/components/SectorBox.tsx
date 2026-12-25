import { memo, useRef, type CSSProperties } from 'react'
import GroupBox from './GroupBox'
import StockBox from './StockBox'
import { LinkIcon } from '@/components/icons/AppIcons'
import type { PopupContent } from './Popup'
import { sectorHeaderFontSize, sectorHeaderHeight, PADDING, type LaidOutSector } from '@/hooks/useHeatmapLayout'
import { TAB_GAP, toJoEokDecimal, toPctSignedGrouped } from '@/utils/format'
import type { ColorScaleConfig } from '@/utils/heatmapColorScale'
import type { StockLabelMode } from '@/utils/heatmapTypes'
import { isInDepthRange } from '@/utils/sectorDepth'
import { REST_GROUP_ID } from '@/utils/mapGroupView'
import { currencySuffix, type CurrencyUnit } from '@/utils/currencyUnit'

interface Props {
  sector: LaidOutSector
  // rect는 이 섹터 박스 전체의 화면상 위치 — 줌인 애니메이션이 어디서부터 확대되는지 계산하는 데 쓴다.
  onSelectSector: (sectorName: string, rect: DOMRect) => void
  onOpenPopup: (content: PopupContent, target: HTMLElement) => void
  // 하위 종목 박스에 전달 — 마우스를 올려 띄운 종목 팝업은 박스를 벗어나면 닫는다.
  onClosePopup: (targetKey: string) => void
  // 하위 종목 박스에만 적용 — 업종 정보는 이 설정과 무관하게 항상 우클릭으로 연다.
  stockPopupOnHover: boolean
  // 헤더를 좌클릭(주 버튼)으로 누르는 "순간"(pointerdown) 알림 — Heatmap이 이걸로
  // suppressSectorHoverBorder를 곧장 켜서, 줌인 애니메이션 시작 전에 hover 테두리가 잠깐
  // 반짝였다가 사라지는 걸 막는다. 우클릭(팝업)은 이 콜백을 아예 안 부른다.
  onHeaderPressStart: () => void
  // 지금 팝업이 떠 있는 섹터/종목의 식별 키(sectorPath/stockPath 기반) — 이 섹터의 키와 일치하면
  // 호버 오버레이를 "고정(pinned)"으로 계속 보여준다(index.css의 .is-pinned). 아래 sectorPath 계산 참고.
  highlightedKey: string | null
  // 루트부터 이 섹터의 부모까지 이어붙인 경로(각 마디는 '\u0000'로 구분) — 하이라이트 키를 sectorId나
  // 이름 하나만으로 만들면 충돌한다: 거래소 분류에서는 모든 노드의 sectorId가 0으로 오고,
  // 드릴다운으로 들어간 섹터는 자기 자신과 같은 이름의 "self" 합성 노드로 다시 감싸일 수 있어(isSelf)
  // 이름만으로도 조상/자손이 겹칠 수 있다. 루트에서부터의 전체 경로는 항상 유일하다.
  ancestorPath: string
  // 셋 다 null = 전부 꺼짐. [min, max]면 그 뎁스 범위(현재 화면 기준 상대 뎁스)에서만 표시.
  marketValueDepthRange: [number, number] | null
  weightedAvgDepthRange: [number, number] | null
  simpleAvgDepthRange: [number, number] | null
  upDownCountDepthRange: [number, number] | null
  // 내 기준 모드가 아닐 때는 섹터 제외 액션 자체를 제공하지 않는다.
  canExclude: boolean
  // 하위 StockBox까지 그대로 관통해서 전달 — 박스 색칠 설정의 단일 출처.
  colorScale: ColorScaleConfig
  // 하위 StockBox까지 그대로 관통해서 전달 — 종목명/등락률 표시 여부를 가르는 넓이 비중(%) 기준.
  labelMinAreaPercent: number
  // 하위 StockBox까지 그대로 관통해서 전달 — 종목명만/등락률만/둘 다 보여줄지.
  stockLabelMode: StockLabelMode
  // 하위 StockBox까지 그대로 관통해서 전달 — 등락률(%) 표시 소수점 자릿수.
  decimalPlaces: number
  currencyUnit?: CurrencyUnit
  topPickSectorKeys: Set<string>
  strongIndustryColor: string
  // 현재 화면의 상대 depth 0이 트리에서 몇 번째 단계인지 나타내는 절대 depth 오프셋.
  depthOffset?: number
  depth?: number
  captureRowMetric?: 'weightedAvgChangeRate' | 'simpleAvgChangeRate'
  // 그룹명 앞 링크 아이콘의 색(지도 첫 화면 대분류에 링크가 있고 스위치가 켜져 있을 때만, 2026-12-23).
  linkColor?: string
  // MAP 그룹 보기 — 맨 안쪽 그룹을 종목 대신 그룹 색 한 칸으로 그린다(2026-12-24 사용자 결정).
  groupView?: boolean
}

// 절대 depth(트리 기준 실제 단계) → 배경/글자색. 배열 끝을 넘으면 마지막 값을 반복한다.
const SECTOR_HEADER_STYLES = [
  { background: 'bg-ui-background', baseColor: 'var(--ui-background)', text: 'text-[var(--accent)]', border: 'border-0' },
  { background: 'bg-ui-panel', baseColor: 'var(--ui-panel)', text: 'text-ui-white', border: 'border-0' },
  { background: 'bg-ui-control', baseColor: 'var(--ui-control)', text: 'text-ui-white', border: 'border-0' },
  { background: 'bg-ui-control-hover', baseColor: 'var(--ui-control-hover)', text: 'text-ui-white', border: 'border-0' },
]

// 시험: 업종 배지 배경 없이 글자만(2026-12-19 사용자 시험 요청). false로 바꾸면 원래 배지.
const SECTOR_NAME_TEXT_ONLY = true

function sectorHeaderStyle(depth: number) {
  return SECTOR_HEADER_STYLES[Math.min(depth, SECTOR_HEADER_STYLES.length - 1)]
}

function SectorBox({
  sector,
  onSelectSector,
  onOpenPopup,
  onClosePopup,
  stockPopupOnHover,
  onHeaderPressStart,
  highlightedKey,
  ancestorPath,
  marketValueDepthRange,
  weightedAvgDepthRange,
  simpleAvgDepthRange,
  upDownCountDepthRange,
  canExclude,
  colorScale,
  labelMinAreaPercent,
  stockLabelMode,
  decimalPlaces,
  currencyUnit = '원',
  topPickSectorKeys,
  strongIndustryColor,
  depthOffset = 0,
  depth = 0,
  captureRowMetric,
  linkColor,
  groupView = false,
}: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  // 이 섹터까지의 전체 경로(루트부터) — 하이라이트 키와 하위로 넘길 ancestorPath에 그대로 쓴다.
  const sectorPath = `${ancestorPath}\u0000${sector.sectorName}`
  const sectorKey = `sector:${sectorPath}`
  const isRestGroup = sector.sectorId === REST_GROUP_ID
  // 그룹 보기의 한 칸. 맨 안쪽 그룹으로 들어가면(isSelf) 더 나눌 그룹이 없어 종목을 보여 준다.
  const isGroupBox = groupView && !sector.isSelf && sector.subSectors.length === 0
  // 팝업이 이 섹터를 대상으로 떠 있는 동안 호버 오버레이를 고정해서 보여준다(index.css의 .is-pinned).
  const isPinned = highlightedKey === sectorKey
  // 업종 정보는 제외 버튼을 사용할 수 있도록 우클릭으로만 연다.
  const openSectorPopup = (target: HTMLElement) => {
    onOpenPopup({
      title: sector.sectorName,
      rows: [
        `시총 가중: ${sector.weightedAvgChangeRate === null ? '-' : toPctSignedGrouped(sector.weightedAvgChangeRate, decimalPlaces)}`,
        `동일 가중: ${sector.simpleAvgChangeRate === null ? '-' : toPctSignedGrouped(sector.simpleAvgChangeRate, decimalPlaces)}`,
        `등락 종목: ▲${advancerCount} ▼${declinerCount} ■${unchangedCount}`,
        `그룹 시총: ${toJoEokDecimal(sector.currentMarketValue / 100_000_000)}${currencySuffix(currencyUnit)}`,
      ],
      // 위 숫자는 제외한 업종·시가총액 구간을 뺀 종목만으로 계산한 값이다(업종 화면 표는 그룹 안 전체 종목). 안내 줄은 2026-12-09 사용자 요청으로 뺐다.
      excludeSector: canExclude && !isRestGroup ? { id: sector.sectorId, name: sector.sectorName } : undefined,
      // 드릴다운으로 들어온 자기 자신(isSelf)은 이미 들어와 있으니 들어가기 아이콘을 두지 않는다.
      enterSector: sector.isSelf || isRestGroup ? undefined : sector.sectorName,
      sectorId: isRestGroup ? undefined : sector.sectorId,
      // 드릴다운으로 들어온 자기 자신은 한 단계 위다.
      sectorLevel: sector.isSelf ? absoluteDepth - 1 : absoluteDepth,
      targetKey: sectorKey,
      tooltip: false,
    }, target)
  }
  const isTopPick = topPickSectorKeys.has(JSON.stringify([sector.sectorId, sector.sectorName])) && !sector.isSelf
  const { advancerCount, declinerCount, unchangedCount } = sector
  // 선택한 한 항목의 값만 이름 없이 표시한다.
  const headerParts = [
    isInDepthRange(weightedAvgDepthRange, depth) && sector.weightedAvgChangeRate !== null
      ? toPctSignedGrouped(sector.weightedAvgChangeRate, decimalPlaces)
      : null,
    isInDepthRange(simpleAvgDepthRange, depth) && sector.simpleAvgChangeRate !== null
      ? toPctSignedGrouped(sector.simpleAvgChangeRate, decimalPlaces)
      : null,
    isInDepthRange(upDownCountDepthRange, depth)
      ? `▲${advancerCount} ▼${declinerCount} ■${unchangedCount}`
      : null,
    isInDepthRange(marketValueDepthRange, depth) ? `${toJoEokDecimal(sector.currentMarketValue / 100_000_000)}${currencySuffix(currencyUnit)}` : null,
  ].filter((part): part is string => part !== null)
  const headerSuffix = headerParts.length > 0 ? `${TAB_GAP}${headerParts.join(TAB_GAP)}` : ''
  const absoluteDepth = depthOffset + depth
  // 강세 업종(채워진 라임 헤더)은 지금 모양 그대로 두고, 나머지 헤더는 헤더 색은 그대로 둔 채 앞의 표시(1단계 ▸, 2단계 ▸▸)와 업종명을 함께 옅은 배경 칩에 담아 종목 박스와 구별한다.
  // 앞 표시: 1단계 ▸, 2단계 ▸▸. 화살표 둘은 사이를 좁혀(글자 간격 -0.15em, 끝에서 같은 만큼 되돌림) 한 덩어리로 보이게 한다.
  const depthMark = absoluteDepth === 2
    ? <><span style={{ letterSpacing: '-0.15em', paddingRight: '0.15em' }}>▸▸</span>{' '}</>
    : absoluteDepth === 1
      ? '▸ '
      : null
  // 배지 색: 흰색을 단계가 깊어질수록 진하게 쓴다(대분류 18%, 중분류 24%, 소분류 이하 30%). 헤더 바탕이 단계별로 조금씩만 밝아져서 같은 투명도로는 단계 차이가 작게 보인다.
  // 강조 색상(라임)은 강세 업종 헤더를 가리키는 색이라 배지에는 쓰지 않는다 — 배지가 라임이면 강세 업종과 구별이 약해진다.
  const nameChipAlpha = [18, 24, 30][Math.min(absoluteDepth, 2)]
  const nameChipBackground = `rgb(255 255 255 / ${nameChipAlpha}%)`
  const headerStyle = isTopPick
    ? {
        background: 'bg-[var(--accent)]',
        baseColor: 'var(--accent)',
        text: 'text-black',
        border: 'border-0 border-transparent',
      }
    : sectorHeaderStyle(absoluteDepth)

  return (
    <div
      ref={boxRef}
      style={{
        position: 'absolute',
        left: sector.x,
        top: sector.y,
        width: sector.width,
        height: sector.height,
        zIndex: isTopPick ? 20 : undefined,
        // 헤더뿐 아니라 아래 hover 오버레이(heatmap-sector-hover-overlay)도 이 값을 그대로
        // 상속해서 쓴다 — 오버레이는 헤더의 형제라 헤더에 걸면 안 내려온다(CSS 변수는 자손에게만
        // 상속), 그래서 둘의 공통 조상인 여기(box-content)에 한 번만 건다.
        '--heatmap-base-color': isTopPick ? strongIndustryColor : headerStyle.baseColor,
      } as CSSProperties}
      data-sector-id={sector.sectorId}
      data-sector-name={sector.sectorName}
      data-japan-report-row={captureRowMetric && sector[captureRowMetric] !== null
        ? JSON.stringify({ name: sector.sectorName, value: toPctSignedGrouped(sector[captureRowMetric]!, decimalPlaces).replace('%', '') })
        : undefined}
      data-capture-row={captureRowMetric && sector[captureRowMetric] !== null
        ? JSON.stringify({ name: sector.sectorName, value: toPctSignedGrouped(sector[captureRowMetric]!, decimalPlaces).replace('%', '') })
        : undefined}
      className={`heatmap-sector-box box-content ${isPinned ? 'is-pinned' : ''}`}
    >
      {/* 강조 테두리 — border(박스를 4px 키워서 지도 맨 아래·오른쪽 끝에서 잘렸다)가 아니라 박스 안쪽 가장자리에 덮어 그리는 층이다.
          박스 크기는 다른 업종과 같고, 테두리는 항상 박스 안에 들어가며 안쪽 종목 박스 위에 보인다. */}
      {isTopPick && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30"
          style={{ boxShadow: `inset 0 0 0 2px ${strongIndustryColor}` }}
        />
      )}
      {/* isSelf(드릴다운으로 들어온 자기 자신)는 헤더 태그를 안 그린다 — breadcrumb에 이미
          "KOSPI > 반도체"처럼 같은 이름이 떠 있어서 중복이기 때문(useHeatmapLayout의 paddingTop도
          이 섹터 몫의 헤더 공간을 아예 안 비워둔다). 그 대신 실제 하위 섹터들이 이 자리를 이어받아
          맨 위(depth 0) 취급을 받는다(아래 subSectors map의 depth 전달 참고). isSelf는 헤더가 아예
          없어 우클릭도 못 받으므로(팝업 대상이 될 수 없음) hover 오버레이도 같이 생략한다. */}
      {isGroupBox && (
        <GroupBox
          name={sector.sectorName}
          // 그룹명 옆에 동일 가중만 보이는 단계는 동일 가중, 그 밖에는 시총 가중 등락률을 쓴다(텔레그램 지도 문구와 같은 기준).
          changeRate={isInDepthRange(simpleAvgDepthRange, depth) && !isInDepthRange(weightedAvgDepthRange, depth) ? sector.simpleAvgChangeRate : sector.weightedAvgChangeRate}
          width={sector.width}
          height={sector.height}
          decimalPlaces={decimalPlaces}
          colorScale={colorScale}
          isPinned={isPinned}
          linkColor={linkColor}
          onSelect={isRestGroup ? undefined : () => { if (boxRef.current) onSelectSector(sector.sectorName, boxRef.current.getBoundingClientRect()) }}
          onOpenPopup={() => { if (boxRef.current) openSectorPopup(boxRef.current) }}
        />
      )}
      {!isGroupBox && !sector.isSelf && sector.height >= sectorHeaderHeight(depth) && (
        <>
          {/* 헤더를 hover(또는 팝업이 뜬 채 고정)했을 때 섹터 박스 전체를 옅게 덮는 오버레이. 표시
              여부는 순수 CSS(:has())로 판정한다(index.css) — 헤더 :hover/:focus-visible 자체를
              트리거로 쓰고, 팝업이 뜬 상태는 위 is-pinned 클래스로 같은 규칙에 얹는다. 하위 섹터의
              헤더를 hover해도 :has(> ...)의 '>'가 직계 자식만 보므로 이 오버레이는 안 뜨고, 그
              하위 섹터 자신의 오버레이만 뜬다. z-index:30은 하위 강세 업종 박스(z-index:20)와
              하위 헤더보다 높다. 선택한 섹터 자신의 헤더는 활성 상태에서 CSS가 31로 올려 기존
              헤더 hover 표기를 유지한다. */}
          <div className="heatmap-sector-hover-overlay absolute inset-0 z-[30] pointer-events-none" aria-hidden="true" />
          {/* 업종 헤더(SectorHeader) — 업종 박스 맨 위 제목. 업종명과 등락률 같은 수치를 한 줄로 보여 준다.
              강조 헤더는 z-30 강조 테두리보다 위에 둔다. 얇은 하위 헤더에서는 테두리 2px이 글자 윗부분을 덮기 때문이다. */}
          <button
            type="button"
            onMouseDown={e => {
              // 오른쪽 버튼 mousedown의 "기본 동작"(포커스 이동)만 막는다 — contextmenu는 별개
              // 이벤트라 여기서 preventDefault해도 그대로 뜬다. index.css에 전역 포커스 리셋 규칙
              // (#root :where(button, ...):focus { outline/box-shadow: none !important })이 있어서,
              // 우클릭으로 이 버튼이 포커스를 받으면 그 !important가 hover/고정 모양의 흰 inset
              // box-shadow를 지워버려 테두리 선만 남는 버그가 있었다 — 애초에 포커스를 안 받게 막는다.
              // pointerdown이 아니라 mousedown을 쓴 이유: preventDefault를 pointerdown에 걸어도
              // 브라우저에 따라 포커스 이동을 못 막는 경우가 있다(마우스 전용 mousedown만 확실하다).
              if (e.button === 2) e.preventDefault()
            }}
            onPointerDown={e => {
              // 주 버튼(왼쪽, button === 0)을 눌렀을 때만 — 우클릭(팝업)까지 같이 걸리면 안 된다.
              // CSS :active는 버튼 구분이 안 돼서(왼쪽이든 오른쪽이든 눌려 있는 동안 매치) 우클릭
              // 프레스 중에도 헤더 hover 테두리가 사라지는 버그가 있었다 — 그래서 JS로 왼쪽만 걸러
              // 처리하고, index.css의 :active 규칙은 없앴다.
              if (e.button === 0) onHeaderPressStart()
            }}
            onClick={e => {
              const rect = boxRef.current?.getBoundingClientRect()
              onSelectSector(sector.sectorName, rect ?? e.currentTarget.getBoundingClientRect())
              // 클릭 후에도 이 버튼에 포커스가 남아서 브라우저 기본 포커스 링이 계속 보이는 걸 방지.
              e.currentTarget.blur()
            }}
            onContextMenu={e => {
              e.preventDefault()
              e.stopPropagation()
              // 팝업 위치/하이라이트는 헤더가 아니라 섹터 박스 전체(boxRef) 기준이어야 한다.
              openSectorPopup(boxRef.current ?? e.currentTarget)
              // 위 onMouseDown이 오른쪽 버튼의 포커스 이동 자체를 막아주지만, 혹시를 대비한 안전망으로
              // 여기서도 한 번 더 blur — 이미 포커스가 없으면 아무 효과 없는 no-op이라 안전하다.
              e.currentTarget.blur()
            }}
            style={{
              height: sectorHeaderHeight(depth),
              fontSize: sectorHeaderFontSize(depth),
              lineHeight: `${sectorHeaderHeight(depth)}px`,
              left: PADDING,
              width: `calc(100% - ${PADDING * 2}px)`,
              ...(isTopPick ? { backgroundColor: strongIndustryColor, color: 'var(--ui-surface)' } : absoluteDepth === 0 ? { color: strongIndustryColor } : {}),
            } as CSSProperties}
            className={`heatmap-sector-header ${isTopPick ? 'heatmap-top-pick-header z-[31]' : 'z-[2]'} absolute top-0 flex items-center overflow-hidden whitespace-nowrap ${isTopPick ? 'px-1' : 'px-0'} text-left font-bold ${headerStyle.border} ${headerStyle.text ?? ''} ${headerStyle.background}`}
          >
            {/* 글줄 높이는 레이아웃이 확보한 헤더 높이와 같아야 한다.
                지표는 작은 글꼴의 기준선만 공유하고 별도 줄 높이를 더하지 않는다. */}
            <span
              className={`flex h-full min-w-0 items-center ${isTopPick ? '' : 'rounded-[3px] px-1'}`}
              // 시험(2026-12-19): 업종 배지 배경을 빼고 글자만 둔다. 되돌리려면 background: isTopPick ? undefined : nameChipBackground.
              style={{ background: isTopPick || SECTOR_NAME_TEXT_ONLY ? undefined : nameChipBackground }}
            >
              <span className="overflow-hidden whitespace-nowrap">
                {linkColor && !sector.isSelf && <LinkIcon data-capture-ignore aria-hidden="true" strokeWidth={2.4} className="mr-[3px] inline-block h-[0.95em] w-[0.95em] align-[-0.1em]" style={{ color: linkColor }} />}
                {depthMark}{sector.sectorName}
                {headerSuffix && <span className="text-[0.9em] font-normal tabular-nums" style={{ lineHeight: 0 }}>{headerSuffix}</span>}
              </span>
            </span>
          </button>
        </>
      )}
      {sector.subSectors.map(sub => (
        <MemoizedSectorBox
          key={sub.sectorName}
          sector={sub}
          onSelectSector={onSelectSector}
          onOpenPopup={onOpenPopup}
          onClosePopup={onClosePopup}
          stockPopupOnHover={stockPopupOnHover}
          onHeaderPressStart={onHeaderPressStart}
          highlightedKey={highlightedKey}
          ancestorPath={sectorPath}
          marketValueDepthRange={marketValueDepthRange}
          weightedAvgDepthRange={weightedAvgDepthRange}
          simpleAvgDepthRange={simpleAvgDepthRange}
          upDownCountDepthRange={upDownCountDepthRange}
          canExclude={canExclude}
          colorScale={colorScale}
          labelMinAreaPercent={labelMinAreaPercent}
          stockLabelMode={stockLabelMode}
          decimalPlaces={decimalPlaces}
          currencyUnit={currencyUnit}
          topPickSectorKeys={topPickSectorKeys}
          strongIndustryColor={strongIndustryColor}
          depthOffset={depthOffset}
          depth={sector.isSelf ? depth : depth + 1}
          groupView={groupView}
        />
      ))}
      {!isGroupBox && sector.boxes.map(box => (
        <StockBox
          key={box.item.stockCode}
          item={box.item}
          x={box.x}
          y={box.y}
          width={box.width}
          height={box.height}
          areaPercent={box.areaPercent}
          labelMinAreaPercent={labelMinAreaPercent}
          stockLabelMode={stockLabelMode}
          decimalPlaces={decimalPlaces}
          currencyUnit={currencyUnit}
          colorScale={colorScale}
          onOpenPopup={onOpenPopup}
          onClosePopup={onClosePopup}
          stockPopupOnHover={stockPopupOnHover}
          highlightedKey={highlightedKey}
          ancestorPath={sectorPath}
        />
      ))}
    </div>
  )
}

// 고스트 지도는 전환 중 opacity·transform만 바뀐다. 그 상태 변경마다 중첩된 업종·종목 박스 전체를
// 다시 계산하지 않도록, 동일 props의 하위 트리는 그대로 재사용한다.
const MemoizedSectorBox = memo(SectorBox)

export default MemoizedSectorBox
