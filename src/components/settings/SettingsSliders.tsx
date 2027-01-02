import { useRef } from 'react'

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
  minAriaLabel,
  maxAriaLabel,
  onChange,
  disabled = false,
  minGap = 0,
}: {
  minIndex: number
  maxIndex: number
  steps: number
  minAriaLabel: string
  maxAriaLabel: string
  onChange: (minIndex: number, maxIndex: number) => void
  disabled?: boolean
  // 두 핸들 사이에 남겨야 하는 칸 수. 눈금이 금액 한 점인 시가총액 범위는 한 칸이라도 남아야 한다.
  minGap?: number
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const sliderSteps = Math.max(steps, 1)

  // 핸들 버튼은 순전히 시각적 표시일 뿐, 실제 클릭/드래그는 트랙 전체가 받는다 — 두 핸들이 겹치면
  // DOM상 나중에 그려지는 쪽(max)이 항상 클릭을 가로채 반대쪽 핸들을 못 잡는 문제를 이렇게 피한다.
  // 클릭 지점이 두 핸들의 중점보다 왼쪽이면 min을, 오른쪽이면 max를 그 위치로 옮긴다.
  //
  // 포인터가 실제로 움직였으면(threshold 이상) "드래그"로 보고 범위를 조정하고, 움직임 없이 그냥
  // 뗐으면("클릭") 가까운 핸들을 그 위치로 옮긴다. 기능 전체의 켜기/끄기는 별도 토글이 담당한다.
  const CLICK_MOVE_THRESHOLD = 4
  const startDrag = (e: React.PointerEvent) => {
    if (disabled) return
    e.preventDefault()
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    const indexFromClientX = (clientX: number) => {
      const inset = 8
      const usableWidth = Math.max(0, rect.width - inset * 2)
      const ratio = usableWidth > 0 ? Math.min(1, Math.max(0, (clientX - rect.left - inset) / usableWidth)) : 0
      return Math.round(ratio * sliderSteps)
    }
    const which: 'min' | 'max' = indexFromClientX(e.clientX) <= (minIndex + maxIndex) / 2 ? 'min' : 'max'
    const startX = e.clientX
    let dragged = false
    const handleMove = (ev: PointerEvent) => {
      if (!dragged && Math.abs(ev.clientX - startX) < CLICK_MOVE_THRESHOLD) return
      dragged = true
      const index = indexFromClientX(ev.clientX)
      if (which === 'min') onChange(Math.max(0, Math.min(index, maxIndex - minGap)), maxIndex)
      else onChange(minIndex, Math.min(sliderSteps, Math.max(index, minIndex + minGap)))
    }
    const handleUp = (ev: PointerEvent) => {
      document.removeEventListener('pointermove', handleMove)
      document.removeEventListener('pointerup', handleUp)
      if (dragged) return
      // 움직이지 않고 뗐다 = 클릭. 가까운 핸들을 그 자리로 옮긴다.
      const index = indexFromClientX(ev.clientX)
      if (which === 'min') onChange(Math.max(0, Math.min(index, maxIndex - minGap)), maxIndex)
      else onChange(minIndex, Math.min(sliderSteps, Math.max(index, minIndex + minGap)))
    }
    document.addEventListener('pointermove', handleMove)
    document.addEventListener('pointerup', handleUp)
  }

  // 데이터가 얕아서 steps가 minIndex/maxIndex(기본값 등으로 미리 정해진 값)보다 작아질 수 있다 —
  // 그대로 두면 핸들이 트랙 밖(100% 너머)으로 밀려나므로 표시 위치만 안전하게 클램프한다.
  const minPct = (Math.min(minIndex, sliderSteps) / sliderSteps) * 100
  const maxPct = (Math.min(maxIndex, sliderSteps) / sliderSteps) * 100

  return (
    <div className="relative isolate">
      <div
        ref={trackRef}
        className={`relative h-4 w-full ${disabled ? 'cursor-not-allowed settings-locked' : 'cursor-pointer'}`}
        onPointerDown={startDrag}
      >
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ui-border" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand"
          style={{ left: `calc(8px + ${minPct}% - ${minPct * 0.16}px)`, width: `calc(${maxPct - minPct}% - ${(maxPct - minPct) * 0.16}px)` }}
        />
        {/* 두 핸들이 같은 칸에 모이면 원 두 개가 겹쳐 화살표가 뭉개진다. 그때는 바깥으로 벌어지는
            화살표 둘을 담은 알약 하나로 그려서, 모여 있어도 양방향으로 벌릴 수 있는 핸들임이 보이게 한다. */}
        {Array.from({ length: sliderSteps + 1 }, (_, index) => {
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
      </div>
      {/* 눈금 글자가 있는 막대와 아래 여백을 맞추는 빈 줄. */}
      <div aria-hidden="true" className="mt-1 h-4" />
    </div>
  )
}

// 라벨 개수(=steps+1)가 슬라이더마다 다르므로, flex justify-between 대신 핸들과 똑같은 방식(각 tick의
// x% 위치에 절대 위치)으로 배치해야 라벨이 항상 그 tick과 x축이 맞는다 — 라벨 폭이 서로 달라도(예:
// "끄기" vs "중분류") 흔들리지 않는다. 양 끝 라벨도 가운데 글자가 핸들 중심 아래에 오도록 가운데 정렬하고,
// 바깥으로 나가는 절반은 설정 창의 좌우 여백(settings-control-inset)이 받아준다.
function SliderTickLabels({ labels, steps, highlightedIndex }: { labels: string[]; steps: number; highlightedIndex: number }) {
  return (
    <div className="relative mx-2 mt-1 h-4 text-[13px]/4 text-ui-muted">
      {labels.map((label, index) => (
        <span
          key={index}
          className={`absolute -translate-x-1/2 whitespace-nowrap transition-colors duration-300 ${highlightedIndex === index ? 'font-medium text-ui-white' : 'text-ui-muted'}`}
          style={{ left: `${(index / steps) * 100}%` }}
        >
          {label}
        </span>
      ))}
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
    <div className={`relative h-4 ${disabled ? 'settings-locked' : ''}`}>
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
// 박스 표시 내용)을 고를 때 쓴다.
export function SingleValueSlider({ index, labels, ariaLabel, onChange, disabled = false }: {
  index: number
  labels: string[]
  ariaLabel: string
  onChange: (index: number) => void
  disabled?: boolean
}) {
  const steps = Math.max(labels.length - 1, 1)
  return (
    <div className="relative">
      <SingleRangeInput min={0} max={steps} step={1} value={index} ariaLabel={ariaLabel} onChange={onChange} disabled={disabled} />
      <SliderTickLabels labels={labels} steps={steps} highlightedIndex={index} />
    </div>
  )
}
