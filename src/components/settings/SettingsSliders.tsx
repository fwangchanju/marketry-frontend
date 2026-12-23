import { useRef, useState, type ReactNode } from 'react'
import { type CursorHint, cursorHintFrom } from '@/components/settings/cursorHint'
import { CursorHintBubble } from '@/components/settings/CursorHintBubble'

// 범위 슬라이더 핸들 안의 화살표. 업종 분류 세로 손잡이(StairChevron)의 꺽쇠를 옆으로 눕힌 모양이다.
function ChevronGlyph({ direction, outward = false }: { direction: 'left' | 'right'; outward?: boolean }) {
  // outward: 핸들(원) 안에서 꺽쇠를 바깥쪽(왼쪽 화살표는 왼쪽, 오른쪽 화살표는 오른쪽)으로 2px 옮긴다.
  const shift = outward ? (direction === 'left' ? '-translate-x-[2px]' : 'translate-x-[2px]') : ''
  return (
    <svg viewBox="0 0 6 10" className={`h-2 shrink-0 ${shift}`} aria-hidden="true">
      <path
        d={direction === 'left' ? 'M5 1 1 5l4 4' : 'M1 1l4 4-4 4'}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// 업종 분류 세로 손잡이와 같은 단색 청록 모양이다.
const RANGE_HANDLE_CLASS =
  'pointer-events-none absolute top-1/2 flex h-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center box-border rounded-full border-0 bg-brand text-ui-surface touch-none'

// 양쪽 끝에 핸들이 있으면 전체 구간 다 보여주고, 핸들을 안쪽으로 옮기면 그 구간(포함) 밖은 제외된다.
// 두 핸들은 서로를 지나칠 수 없다(겹치는 건 허용 — 그러면 그 한 칸만 표시).
export function RangeSlider({
  minIndex,
  maxIndex,
  steps,
  labels,
  minAriaLabel,
  maxAriaLabel,
  onChange,
  disabled = false,
  maxSelectableIndex,
  limitReason,
  disabledReason,
  labelsAbove = false,
  showTicks = false,
  minGap = 0,
}: {
  minIndex: number
  maxIndex: number
  steps: number
  labels: string[]
  minAriaLabel: string
  maxAriaLabel: string
  onChange: (minIndex: number, maxIndex: number) => void
  disabled?: boolean
  // 눈금은 전부 보여주되, 실제로 이동할 수 있는 마지막 인덱스만 제한한다.
  maxSelectableIndex?: number
  limitReason?: ReactNode
  disabledReason?: ReactNode
  labelsAbove?: boolean
  showTicks?: boolean
  // 두 핸들 사이에 남겨야 하는 칸 수. 눈금이 금액 한 점인 시가총액 범위는 한 칸이라도 남아야 한다.
  minGap?: number
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [limitHintVisible, setLimitHintVisible] = useState(false)
  const [hintPos, setHintPos] = useState<CursorHint | null>(null)
  // 끌고 있는 동안은 핸들이 손을 늦게 따라오지 않도록 아주 짧게, 눌러서 옮길 때는 0.3초 동안 미끄러진다.
  const sliderSteps = Math.max(steps, 1)
  const selectableMaxIndex = Math.min(sliderSteps, maxSelectableIndex ?? sliderSteps)

  // 핸들 버튼은 순전히 시각적 표시일 뿐, 실제 클릭/드래그는 트랙 전체가 받는다 — 두 핸들이 겹치면
  // DOM상 나중에 그려지는 쪽(max)이 항상 클릭을 가로채 반대쪽 핸들을 못 잡는 문제를 이렇게 피한다.
  // 클릭 지점이 두 핸들의 중점보다 왼쪽이면 min을, 오른쪽이면 max를 그 위치로 옮긴다.
  //
  // 포인터가 실제로 움직였으면(threshold 이상) "드래그"로 보고 범위를 조정하고, 움직임 없이 그냥
  // 뗐으면("클릭") 가까운 핸들을 그 위치로 옮긴다. 기능 전체의 켜기/끄기는 별도 토글이 담당한다.
  const CLICK_MOVE_THRESHOLD = 4
  const startDrag = (e: React.PointerEvent) => {
    if (disabled) {
      if (disabledReason) setLimitHintVisible(true)
      return
    }
    e.preventDefault()
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    const rawIndexFromClientX = (clientX: number) => {
      const inset = 8
      const usableWidth = Math.max(0, rect.width - inset * 2)
      const ratio = usableWidth > 0 ? Math.min(1, Math.max(0, (clientX - rect.left - inset) / usableWidth)) : 0
      return Math.round(ratio * sliderSteps)
    }
    const selectableIndexFromClientX = (clientX: number) => Math.min(rawIndexFromClientX(clientX), selectableMaxIndex)
    // 바깥쪽 뎁스는 현재 선택 가능한 상한에서 멈춘다.
    const dragIndexFromClientX = (clientX: number) => {
      const index = selectableIndexFromClientX(clientX)
      return Math.min(selectableMaxIndex, index)
    }
    const which: 'min' | 'max' = dragIndexFromClientX(e.clientX) <= (minIndex + maxIndex) / 2 ? 'min' : 'max'
    const startX = e.clientX
    let dragged = false
    const handleMove = (ev: PointerEvent) => {
      if (!dragged && Math.abs(ev.clientX - startX) < CLICK_MOVE_THRESHOLD) return
      dragged = true
      const index = dragIndexFromClientX(ev.clientX)
      if (which === 'min') onChange(Math.max(0, Math.min(index, maxIndex - minGap)), maxIndex)
      else onChange(minIndex, Math.min(selectableMaxIndex, Math.max(index, minIndex + minGap)))
    }
    const handleUp = (ev: PointerEvent) => {
      document.removeEventListener('pointermove', handleMove)
      document.removeEventListener('pointerup', handleUp)
      if (dragged) return
      // 움직이지 않고 뗐다 = 클릭. 가까운 핸들을 그 자리로 옮긴다.
      const index = dragIndexFromClientX(ev.clientX)
      if (which === 'min') onChange(Math.max(0, Math.min(index, maxIndex - minGap)), maxIndex)
      else onChange(minIndex, Math.min(selectableMaxIndex, Math.max(index, minIndex + minGap)))
    }
    document.addEventListener('pointermove', handleMove)
    document.addEventListener('pointerup', handleUp)
  }

  // 데이터가 얕아서 steps가 minIndex/maxIndex(기본값 등으로 미리 정해진 값)보다 작아질 수 있다 —
  // 그대로 두면 핸들이 트랙 밖(100% 너머)으로 밀려나므로 표시 위치만 안전하게 클램프한다.
  const minPct = (Math.min(minIndex, selectableMaxIndex) / sliderSteps) * 100
  const maxPct = (Math.min(maxIndex, selectableMaxIndex) / sliderSteps) * 100
  const blockedStartPct = ((selectableMaxIndex + 0.5) / sliderSteps) * 100
  const labelSteps = Math.max(labels.length - 1, 1)
  const visibleReason = disabled ? disabledReason : limitReason

  return (
    <div
      className={`relative isolate ${labelsAbove ? 'flex flex-col' : ''}`}
      onPointerEnter={e => {
        setHintPos(cursorHintFrom(e))
        if (disabled && disabledReason) setLimitHintVisible(true)
      }}
      onPointerMove={e => setHintPos(cursorHintFrom(e))}
      onPointerLeave={() => setLimitHintVisible(false)}
    >
      <div
        ref={trackRef}
        className={`relative h-4 w-full ${disabled ? 'cursor-not-allowed opacity-35' : 'cursor-pointer'}`}
        onPointerDown={startDrag}
      >
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ui-border" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand"
          style={{ left: `calc(8px + ${minPct}% - ${minPct * 0.16}px)`, width: `calc(${maxPct - minPct}% - ${(maxPct - minPct) * 0.16}px)` }}
        />
        {/* 두 핸들이 같은 칸에 모이면 원 두 개가 겹쳐 화살표가 뭉개진다. 그때는 바깥으로 벌어지는
            화살표 둘을 담은 알약 하나로 그려서, 모여 있어도 양방향으로 벌릴 수 있는 핸들임이 보이게 한다. */}
        {showTicks && Array.from({ length: sliderSteps + 1 }, (_, index) => {
          const pct = index / sliderSteps * 100
          return <span key={index} aria-hidden="true" className="pointer-events-none absolute top-1/2 h-2 w-px -translate-x-1/2 -translate-y-1/2 bg-ui-muted" style={{ left: `calc(8px + ${pct}% - ${pct * 0.16}px)` }} />
        })}
        {minPct === maxPct ? (
          <div
            aria-label={`${minAriaLabel} / ${maxAriaLabel}`}
            className={`${RANGE_HANDLE_CLASS} z-10 w-7 gap-2`}
            style={{ left: `calc(8px + ${minPct}% - ${minPct * 0.16}px)` }}
          >
            <ChevronGlyph direction="left" />
            <ChevronGlyph direction="right" />
          </div>
        ) : (
          <>
            <div aria-label={minAriaLabel} className={`${RANGE_HANDLE_CLASS} z-10 w-4`} style={{ left: `calc(8px + ${minPct}% - ${minPct * 0.16}px)` }}>
              <ChevronGlyph direction="left" outward />
            </div>
            <div aria-label={maxAriaLabel} className={`${RANGE_HANDLE_CLASS} z-20 w-4`} style={{ left: `calc(8px + ${maxPct}% - ${maxPct * 0.16}px)` }}>
              <ChevronGlyph direction="right" outward />
            </div>
          </>
        )}
        {!disabled && selectableMaxIndex < sliderSteps && (
          <div
            className="absolute inset-y-0 right-0 z-30 cursor-not-allowed"
            style={{ left: `calc(8px + ${blockedStartPct}% - ${blockedStartPct * 0.16}px)` }}
            onPointerEnter={() => setLimitHintVisible(true)}
            onPointerLeave={() => setLimitHintVisible(false)}
            onPointerDown={e => {
              e.stopPropagation()
              setLimitHintVisible(true)
            }}
          />
        )}
      </div>
      <div className={`${labelsAbove ? 'order-first mb-1' : ''} ${disabled ? 'opacity-35' : ''}`}>
        <SliderTickLabels
          labels={labels}
          steps={labelSteps}
          highlightedRange={[minIndex, maxIndex]}
          blockedFromIndex={disabled && disabledReason ? 0 : !disabled && selectableMaxIndex < sliderSteps ? selectableMaxIndex + 1 : undefined}
          onBlockedHintChange={setLimitHintVisible}
        />
      </div>
      {limitHintVisible && hintPos && visibleReason && (disabled || selectableMaxIndex < sliderSteps) && (
        <CursorHintBubble hint={hintPos}>
          {visibleReason}
        </CursorHintBubble>
      )}
    </div>
  )
}

// 라벨 개수(=steps+1)가 슬라이더마다 다르므로, flex justify-between 대신 핸들과 똑같은 방식(각 tick의
// x% 위치에 절대 위치)으로 배치해야 라벨이 항상 그 tick과 x축이 맞는다 — 라벨 폭이 서로 달라도(예:
// "끄기" vs "중분류") 흔들리지 않는다. 양 끝 라벨도 가운데 글자가 핸들 중심 아래에 오도록 가운데 정렬하고,
// 바깥으로 나가는 절반은 설정 창의 좌우 여백(settings-control-inset)이 받아준다.
// inset=false면 양 끝 라벨을 핸들 중심이 아니라 슬라이더 줄(트랙)의 왼쪽·오른쪽 끝에 가운데 맞춘다(상위 업종 강조 개수 슬라이더만 쓴다).
function SliderTickLabels({
  labels,
  steps,
  inset = true,
  alignDecimalPoint = false,
  highlightedIndex,
  highlightedRange,
  blockedFromIndex,
  onBlockedHintChange,
}: {
  labels: string[]
  steps: number
  inset?: boolean
  // 소수점이 있는 라벨은 점의 중심을 눈금에 맞춘다.
  alignDecimalPoint?: boolean
  highlightedIndex?: number
  highlightedRange?: [number, number]
  blockedFromIndex?: number
  onBlockedHintChange?: (visible: boolean, index?: number) => void
}) {
  return (
    <div className={`relative mt-1 h-4 text-[13px]/4 text-ui-muted ${inset ? 'mx-2' : ''}`}>
      {labels.map((label, index) => {
        const decimalIndex = alignDecimalPoint ? label.indexOf('.') : -1
        const blocked = blockedFromIndex !== undefined && index >= blockedFromIndex
        const highlighted = highlightedIndex === index || (
          highlightedRange !== undefined && index >= highlightedRange[0] && index <= highlightedRange[1]
        )
        return (
          <span
            key={index}
            className={`absolute whitespace-nowrap transition-colors duration-300 ${blocked ? 'cursor-not-allowed text-ui-muted' : highlighted ? 'font-medium text-ui-white' : 'text-ui-muted'} ${
              '-translate-x-1/2'
            }`}
            style={{ left: `${(index / steps) * 100}%` }}
            onPointerEnter={blocked ? () => onBlockedHintChange?.(true, index) : undefined}
            onPointerLeave={blocked ? () => onBlockedHintChange?.(false) : undefined}
            onPointerDown={blocked ? () => onBlockedHintChange?.(true, index) : undefined}
          >
            {decimalIndex >= 0 ? (
              <>
                <span className="absolute right-full">{label.slice(0, decimalIndex)}</span>
                .
                <span className="absolute left-full">{label.slice(decimalIndex + 1)}</span>
              </>
            ) : label}
          </span>
        )
      })}
    </div>
  )
}

// 싱글 슬라이더의 실제 레일도 듀얼 슬라이더와 같은 양 끝 핸들 중심(좌우 8px 안쪽)에 맞춘다.
export function SingleRangeInput({
  value,
  min,
  max,
  step,
  ariaLabel,
  onChange,
  disabled = false,
  ariaValueText,
  smooth = true,
}: {
  value: number
  min: number
  max: number
  step: number
  ariaLabel: string
  onChange: (value: number) => void
  disabled?: boolean
  ariaValueText?: string
  // false면 손잡이를 미끄러뜨리지 않고 브라우저 기본 손잡이를 그대로 쓴다 — 값이 끊김 없이 이어지는 슬라이더(박스 크기, 텍스트 표시 기준)는 끌 때 손잡이가 늦게 따라오지 않게 이렇게 둔다.
  smooth?: boolean
}) {
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100
  return (
    <div className={`relative h-4 ${disabled ? 'opacity-35' : ''}`}>
      <span aria-hidden="true" data-slider-track className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ui-border" />
      <span
        aria-hidden="true"
        className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand"
        style={{ width: `calc(8px + ${pct}% - ${pct * 0.16}px)` }}
      />
      {/* 눈에 보이는 손잡이 — 아래 input의 기본 손잡이는 투명하게 두고, 이 손잡이가 값 위치로 바로 옮겨진다(전환 없음). */}
      {smooth && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 box-border h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-0 bg-brand"
          style={{ left: `calc(8px + ${pct}% - ${pct * 0.16}px)` }}
        />
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        aria-valuetext={ariaValueText}
        onChange={e => onChange(Number(e.target.value))}
        disabled={disabled}
        className={`settings-single-slider absolute inset-0 block h-4 w-full disabled:cursor-not-allowed ${smooth ? '' : 'is-native-thumb'}`}
      />
    </div>
  )
}

// 핸들 하나로 딱 하나의 칸만 고르는 슬라이더 — RangeSlider와 달리 범위가 아니라 단일 값(예: 종목
// 박스 표시 내용)을 고를 때 쓴다. 눈금 라벨 배치 방식은 RangeSlider와 동일(라벨 폭과 무관하게 위치 고정).
export function SingleValueSlider({
  index,
  labels,
  ariaLabel,
  onChange,
  disabled = false,
  maxSelectableIndex,
  blockedReason,
  labelsAtTrackEnds = false,
  alignDecimalPoint = false,
}: {
  index: number
  labels: string[]
  ariaLabel: string
  onChange: (index: number) => void
  disabled?: boolean
  // true면 양 끝 눈금 글자를 손잡이 중심이 아니라 슬라이더 줄의 양끝에 가운데 맞춘다(상위 업종 강조 개수).
  labelsAtTrackEnds?: boolean
  alignDecimalPoint?: boolean
  // 눈금은 전부 보여주되, 이 인덱스를 넘는 칸은 고를 수 없고 blockedReason을 말풍선으로 알려준다.
  maxSelectableIndex?: number
  blockedReason?: (blockedLabel: string) => ReactNode
}) {
  const steps = Math.max(labels.length - 1, 1)
  const selectableMax = Math.min(maxSelectableIndex ?? steps, steps)
  const isCapped = selectableMax < steps
  const [hintVisible, setHintVisible] = useState(false)
  const [hintPos, setHintPos] = useState<CursorHint | null>(null)
  const [blockedIndex, setBlockedIndex] = useState(steps)
  return (
    <div
      className="relative"
      onPointerEnter={e => setHintPos(cursorHintFrom(e))}
      onPointerMove={e => setHintPos(cursorHintFrom(e))}
      onPointerLeave={() => setHintVisible(false)}
    >
      <SingleRangeInput
        min={0}
        max={steps}
        step={1}
        value={index}
        ariaLabel={ariaLabel}
        onChange={next => {
          if (next > selectableMax) {
            setBlockedIndex(next)
            setHintVisible(true)
            // 이미 고를 수 있는 가장 끝 칸이면 값이 그대로라서 저장하지 않는다 — 저장하면 다른 분류에서 골라 둔 더 깊은 단계가 덮어써진다.
            if (index === selectableMax) return
          }
          onChange(Math.min(next, selectableMax))
        }}
        disabled={disabled}
      />
      <SliderTickLabels
        labels={labels}
        steps={steps}
        inset={!labelsAtTrackEnds}
        alignDecimalPoint={alignDecimalPoint}
        highlightedIndex={index}
        blockedFromIndex={isCapped ? selectableMax + 1 : undefined}
        onBlockedHintChange={isCapped ? (visible, blocked) => {
          setHintVisible(visible)
          if (blocked !== undefined) setBlockedIndex(blocked)
        } : undefined}
      />
      {hintVisible && hintPos && isCapped && blockedReason && (
        <CursorHintBubble hint={hintPos}>{blockedReason(labels[blockedIndex] ?? '')}</CursorHintBubble>
      )}
    </div>
  )
}
