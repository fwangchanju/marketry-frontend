import { Fragment, useRef } from 'react'

// 계단식 업종 칸(업종 분류 깊이·지표 표시 단계가 같이 쓴다) — 대분류·중분류(▸)·소분류(▸▸)를 지도 업종 헤더 모양(칸 18px, 간격 3px)으로 쌓고 꺾인 선으로 잇는다.
// 칸과 배지는 고르는 버튼이 아니라 상태 표시이고, 고르는 건 오른쪽 세로 트랙(STAIR_RAIL 폭)의 손잡이가 맡는다.
// 3단계가 항목 안(제목 위에서 아래 구분선까지 115px)에 들어간다.
const STAIR_ROW = 25
const STAIR_GAP = 6
const STAIR_STEP = 14
const STAIR_RAIL = 16
const stairCenterOf = (index: number) => index * (STAIR_ROW + STAIR_GAP) + STAIR_ROW / 2
// 세로 트랙 위 포인터 높이에서 가리키는 칸 번호(범위 밖이면 그대로 둔다 — 선택할 수 없는 칸을 가리키는지 알아내는 데 쓴다).
const stairRawIndex = (rect: DOMRect, clientY: number) => Math.round((clientY - rect.top - STAIR_ROW / 2) / (STAIR_ROW + STAIR_GAP))
const stairHeight = (count: number) => count * STAIR_ROW + (count - 1) * STAIR_GAP

function StairChevron({ direction, className = '' }: { direction: 'up' | 'down'; className?: string }) {
  return (
    <svg viewBox="0 0 10 6" className={`w-2 ${className}`}>
      <path d={direction === 'up' ? 'M1 5l4-4 4 4' : 'M1 1l4 4 4-4'} fill="none" stroke="var(--ui-surface)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// litFrom~litTo(포함)의 칸은 배경이 강조색으로 켜지고 나머지는 흐려진다. 선택할 수 없는 칸(maxSelectableIndex 아래)은 더 흐리고 blockedHint(말풍선)를 단다.
function StairRows({
  labels,
  litFrom,
  litTo,
  maxSelectableIndex,
  blockedHint,
  valueLabel,
  selectedIndex,
  selectedThroughIndex,
  dimUnselectedRows = false,
  railWidth = STAIR_RAIL,
}: {
  labels: string[]
  litFrom: number
  litTo: number
  maxSelectableIndex: number
  blockedHint: (label: string) => string
  // 켜진 칸의 배지 옆에 덧붙이는 값 글자(지표 표시 단계에 덧붙일 지표 이름).
  valueLabel?: string
  // 레일에서 현재 선택한 단계. 선택 행은 기본 칸보다 한 단계 밝게 표시한다.
  selectedIndex?: number
  // 누적 선택에서 선택 단계까지의 앞선 단계도 선택 배경으로 표시한다.
  selectedThroughIndex?: number
  // 단일 단계 선택에서는 현재 선택되지 않은 단계 선택 영역 전체를 흐리게 표시한다.
  dimUnselectedRows?: boolean
  railWidth?: number
}) {
  return (
    <>
      {labels.map((label, index) => {
        const blocked = index > maxSelectableIndex
        const selected = selectedIndex === index || (selectedThroughIndex !== undefined && index <= selectedThroughIndex)
        const lit = index >= litFrom && index <= litTo
        const unselected = dimUnselectedRows ? !selected : !lit
        const rowOpacity = blocked ? 0.1 : unselected ? 0.7 : 1
        const top = index * (STAIR_ROW + STAIR_GAP)
        const left = index * STAIR_STEP
        const mark = index === 0 ? null : index === 1 ? '▸ ' : (
          <>
            <span style={{ letterSpacing: '-0.15em', paddingRight: '0.15em' }}>{'▸'.repeat(index)}</span>{' '}
          </>
        )
        return (
          <Fragment key={label}>
            {index > 0 && (
              <span
                aria-hidden="true"
                className="absolute rounded-bl-[3px] border-0 border-b-2 border-l-2 border-solid border-ui-border"
                style={{ left: left - STAIR_STEP + 8, top: top - STAIR_GAP, width: STAIR_STEP - 8, height: STAIR_GAP + STAIR_ROW / 2, opacity: rowOpacity }}
              />
            )}
            <div
              data-hint={blocked ? blockedHint(label) : undefined}
              className={`absolute flex items-center rounded-[4px] ${selected ? 'bg-ui-control-hover' : 'bg-ui-control'} text-left text-[12px] font-bold leading-none text-ui-white`}
              style={{ left, top, width: `calc(100% - ${left + railWidth}px)`, height: STAIR_ROW, opacity: rowOpacity }}
            >
              <span className="settings-depth-level-badge ml-[2.5px] whitespace-nowrap rounded-[4px] px-1.5 leading-[20px]">
                {mark}{label}
              </span>
              {valueLabel && lit && !blocked && <span className="ml-2.5 truncate text-[13px] font-medium">{valueLabel}</span>}
            </div>
          </Fragment>
        )
      })}
    </>
  )
}

const STAIR_HANDLE_BASE =
  'absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-0'

// 업종 단계 선택은 모두 오른쪽 레일로 한다. 맵 깊이는 누적, 그래프·상위 업종 강조는 단일 단계로 고른다.
export function DepthStairSelect({
  depth,
  labels,
  label,
  onChange,
  disabled = false,
  maxSelectableIndex,
  single = false,
  blockedHint = label => `현재 분류에는\n${label} 단계가 없습니다.`,
}: {
  depth: number
  labels: string[]
  label: string
  onChange: (index: number) => void
  disabled?: boolean
  maxSelectableIndex: number
  // true면 각 단계 눈금을 표시해 하나의 단계를 고른다(그래프·상위 업종 강조). 기본은 맵에서 깊이를 누적 조절한다.
  single?: boolean
  blockedHint?: (label: string) => string
}) {
  const last = labels.length - 1
  const railRef = useRef<HTMLDivElement>(null)
  // 선택할 수 없는 깊은 칸 높이에 포인터가 있으면 트랙에 이유 말풍선을 단다(손잡이를 그쪽으로 끌어도 안 움직이는 이유).
  // 말풍선은 같은 마우스 움직임에서 곧바로 떠야 하므로(상태로 두면 다음 움직임에야 반영된다) data-hint를 DOM에 바로 쓴다.
  const updateHint = (clientY: number) => {
    const rail = railRef.current
    if (!rail) return
    const raw = stairRawIndex(rail.getBoundingClientRect(), clientY)
    if (raw > maxSelectableIndex && raw <= last) rail.dataset.hint = blockedHint(labels[raw])
    else delete rail.dataset.hint
  }
  const pickByPointer = (clientY: number) => {
    if (disabled) return
    const rect = railRef.current?.getBoundingClientRect()
    if (!rect) return
    const raw = stairRawIndex(rect, clientY)
    const next = Math.max(0, Math.min(maxSelectableIndex, raw))
    if (next !== depth - 1) onChange(next)
  }
  return (
    <div
      role="group"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={`relative ${disabled ? 'pointer-events-none' : ''}`}
      style={{ height: stairHeight(labels.length) }}
    >
      <StairRows
        railWidth={0}
        labels={labels}
        litFrom={0}
        litTo={single ? last : depth - 1}
        maxSelectableIndex={maxSelectableIndex}
        blockedHint={blockedHint}
        selectedIndex={depth - 1}
        selectedThroughIndex={single ? undefined : depth - 1}
        dimUnselectedRows
      />
      <div
          ref={railRef}
          className="group absolute -right-[20px] top-0 h-full cursor-pointer touch-none"
          style={{ width: STAIR_RAIL }}
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId)
            updateHint(e.clientY)
            pickByPointer(e.clientY)
          }}
          onPointerMove={e => {
            updateHint(e.clientY)
            if (e.currentTarget.hasPointerCapture(e.pointerId)) pickByPointer(e.clientY)
          }}
          onPointerLeave={e => { delete e.currentTarget.dataset.hint }}
        >
          <span className="pointer-events-none absolute left-[6px] w-[4px] rounded-full bg-ui-border" style={{ top: stairCenterOf(0), height: stairCenterOf(last) - stairCenterOf(0) }} />
          <span className="pointer-events-none absolute left-[6px] w-[4px] rounded-full bg-brand" style={{ top: stairCenterOf(0), height: single ? 0 : stairCenterOf(depth - 1) - stairCenterOf(0) }} />
          <span
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={label}
            aria-disabled={disabled || undefined}
            aria-orientation="vertical"
            aria-valuemin={1}
            aria-valuemax={maxSelectableIndex + 1}
            aria-valuenow={depth}
            aria-valuetext={labels[depth - 1]}
            onKeyDown={e => {
              if (disabled) return
              if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); onChange(Math.max(0, depth - 2)) }
              else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); onChange(Math.min(maxSelectableIndex, depth)) }
            }}
            className={`${STAIR_HANDLE_BASE} size-3 bg-brand`}
            style={{ top: stairCenterOf(depth - 1) }}
          />
      </div>
    </div>
  )
}

// 지표 표시 단계 — 업종 분류 깊이와 같은 계단 칸에 손잡이 둘(위 ︿ = 시작 단계, 아래 ﹀ = 끝 단계)을 둔다. 두 손잡이 사이(포함)의 칸이 켜진다.
// 두 손잡이가 같은 칸에 모이면 ︿﹀가 함께 든 알약 하나로 그리고, 그때는 처음 움직이는 방향(위/아래)으로 어느 쪽을 잡았는지 정한다.
export function DepthStairRange({
  minIndex,
  maxIndex,
  labels,
  onChange,
  disabled = false,
  maxSelectableIndex,
  blockedHint,
  valueLabel,
}: {
  minIndex: number
  maxIndex: number
  labels: string[]
  onChange: (minIndex: number, maxIndex: number) => void
  disabled?: boolean
  maxSelectableIndex: number
  blockedHint: string
  // 켜진 칸마다 배지 옆에 보이는 값(3-2) 업종 지표에서 고른 이름).
  valueLabel?: string
}) {
  const last = labels.length - 1
  const railRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<'min' | 'max' | null>(null)
  const updateHint = (clientY: number) => {
    const rail = railRef.current
    if (!rail) return
    const raw = stairRawIndex(rail.getBoundingClientRect(), clientY)
    if (raw > maxSelectableIndex && raw <= last) rail.dataset.hint = blockedHint
    else delete rail.dataset.hint
  }
  const indexFromPointer = (clientY: number) => {
    const rect = railRef.current?.getBoundingClientRect()
    if (!rect) return minIndex
    const raw = stairRawIndex(rect, clientY)
    return Math.max(0, Math.min(maxSelectableIndex, raw))
  }
  const apply = (index: number) => {
    if (disabled) return
    let which = dragRef.current
    if (!which) {
      if (index < minIndex) which = 'min'
      else if (index > maxIndex) which = 'max'
      else return
      if (minIndex === maxIndex) dragRef.current = which
    }
    if (which === 'min') onChange(Math.min(index, maxIndex), maxIndex)
    else onChange(minIndex, Math.max(index, minIndex))
  }
  const merged = minIndex === maxIndex
  const handleKeys = (which: 'min' | 'max') => (e: React.KeyboardEvent) => {
    if (disabled) return
    const delta = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0
    if (!delta) return
    e.preventDefault()
    if (which === 'min') onChange(Math.max(0, Math.min(minIndex + delta, maxIndex)), maxIndex)
    else onChange(minIndex, Math.max(minIndex, Math.min(maxIndex + delta, maxSelectableIndex)))
  }
  const handleStyle = (index: number) => ({ top: stairCenterOf(index) })
  const singleClass = `${STAIR_HANDLE_BASE} size-3 bg-brand`
  return (
    <div
      role="group"
      aria-label="지표 표시 단계"
      aria-disabled={disabled || undefined}
      className={`relative ${disabled ? 'cursor-not-allowed' : ''}`}
      style={{ height: stairHeight(labels.length) }}
    >
      <StairRows railWidth={0} labels={labels} litFrom={minIndex} litTo={maxIndex} maxSelectableIndex={maxSelectableIndex} blockedHint={() => blockedHint} valueLabel={valueLabel} />
      <div
        ref={railRef}
        className={`group absolute -right-[20px] top-0 h-full touch-none ${disabled ? 'pointer-events-none' : 'cursor-pointer'}`}
        style={{ width: STAIR_RAIL }}
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId)
          updateHint(e.clientY)
          const index = indexFromPointer(e.clientY)
          dragRef.current = minIndex === maxIndex ? null : index <= (minIndex + maxIndex) / 2 ? 'min' : 'max'
          apply(index)
        }}
        onPointerMove={e => {
          updateHint(e.clientY)
          if (e.currentTarget.hasPointerCapture(e.pointerId)) apply(indexFromPointer(e.clientY))
        }}
        onPointerLeave={e => { delete e.currentTarget.dataset.hint }}
        onPointerUp={() => { dragRef.current = null }}
      >
        <span className="pointer-events-none absolute left-[6px] w-[4px] rounded-full bg-ui-border" style={{ top: stairCenterOf(0), height: stairCenterOf(last) - stairCenterOf(0) }} />
        <span className="pointer-events-none absolute left-[6px] w-[4px] rounded-full bg-brand" style={{ top: stairCenterOf(minIndex), height: stairCenterOf(maxIndex) - stairCenterOf(minIndex) }} />
        {merged ? (
          <span
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label="지표 표시 단계"
            aria-disabled={disabled || undefined}
            aria-valuetext={labels[minIndex]}
            onKeyDown={e => {
              if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') handleKeys('min')(e)
              else handleKeys('max')(e)
            }}
            className={`${STAIR_HANDLE_BASE} h-6 w-3 flex-col gap-2 bg-brand`}
            style={handleStyle(minIndex)}
          >
            <StairChevron direction="up" />
            <StairChevron direction="down" />
          </span>
        ) : (
          <>
            <span role="slider" tabIndex={disabled ? -1 : 0} aria-disabled={disabled || undefined} aria-label="지표 표시 시작 단계" aria-valuetext={labels[minIndex]} onKeyDown={handleKeys('min')} className={`${singleClass} z-10`} style={handleStyle(minIndex)}>
              <StairChevron direction="up" className="-translate-y-[2px]" />
            </span>
            <span role="slider" tabIndex={disabled ? -1 : 0} aria-disabled={disabled || undefined} aria-label="지표 표시 끝 단계" aria-valuetext={labels[maxIndex]} onKeyDown={handleKeys('max')} className={`${singleClass} z-20`} style={handleStyle(maxIndex)}>
              <StairChevron direction="down" className="translate-y-[2px]" />
            </span>
          </>
        )}
      </div>
    </div>
  )
}
