import type { CSSProperties } from 'react'
import { useOffHoverMute } from '@/hooks/useOffHoverMute'
import { TOOLBAR_ICON_BUTTON_CLASS, TOOLBAR_ICON_CLASS, TOOLBAR_ICON_STROKE } from '@/components/toolbarIconButton'
import { PauseIcon, PlayIcon, ReplayIcon } from '@/components/icons/AppIcons'
import type { MapReplay } from '@/hooks/useMapReplay'

const timeLabel = (snapshotTime: string) => snapshotTime.slice(11, 16)

// 재생 버튼 설명 — 시계(새로고침) 설명과 같은 말투. 5분 단위 시세는 최근 5거래일만 남는다(SectorPriceSnapshotService 정리 기준).
export const MAP_REPLAY_HELP = '정규장을 5분 단위로 재생합니다.\n최근 5거래일만 가능합니다.'

// 툴바의 하루 재생 버튼 — 돋보기 옆에 두고, 누르면 시계 옆부터 이 버튼 앞까지 재생 막대가 펼쳐진다. 열려 있는 동안은 핀처럼 청록이다.
// 재생할 수 있는지 아직 모르면(replay가 null) 같은 자리에 흐리게 두고 누를 수 없게 한다(2026-12-24 사용자 결정).
export function MapReplayButton({ replay }: { replay: MapReplay | null }) {
  const isOpen = replay?.isOpen ?? false
  const hoverMute = useOffHoverMute(isOpen)
  return (
    <button
      type="button"
      aria-label={isOpen ? '하루 재생 닫기' : '하루 재생'}
      aria-pressed={isOpen}
      disabled={replay === null}
      data-hint={MAP_REPLAY_HELP}
      {...hoverMute}
      onClick={replay?.toggleOpen}
      className={`${TOOLBAR_ICON_BUTTON_CLASS} ${isOpen ? 'text-[var(--brand)]' : 'text-ui-text'}`}
    >
      <ReplayIcon strokeWidth={TOOLBAR_ICON_STROKE} className={TOOLBAR_ICON_CLASS} aria-hidden />
    </button>
  )
}

// 재생 막대 — 시각 옮기기(끌기·방향키), 재생·멈춤, 속도. 누르는 것은 모두 오른쪽 하루 재생 버튼 옆에 모은다(2026-12-24 사용자 결정). 닫기는 툴바의 하루 재생 버튼이 맡는다(× 없음, 2026-12-17 사용자 결정). 미리 받은 구간은 막대에 옅게 칠한다.
export function MapReplayBar({ replay }: { replay: MapReplay }) {
  // 막대는 늘 하루 전체(09:00~15:30) 길이다. 시각 글자는 두지 않고 왼쪽 시계가 맡는다(2026-12-17 사용자 결정).
  const span = Math.max(1, replay.slotCount - 1)
  const at = (count: number) => (Math.max(0, count - 1) / span) * 100
  const played = at(replay.index + 1)
  const loaded = Math.max(played, at(replay.loadedCount))
  const available = at(replay.times.length)
  const trackStyle: CSSProperties = {
    // 지나간 곳 청록, 미리 받은 곳 밝은 회색, 아직 받지 않은 곳 회색, 아직 오지 않은 시간(오늘) 어두운 칸.
    background: `linear-gradient(to right, var(--brand) ${played}%, var(--ui-control-hover) ${played}%, var(--ui-control-hover) ${loaded}%, var(--ui-control) ${loaded}%, var(--ui-control) ${available}%, var(--ui-surface) ${available}%)`,
  }
  return (
    // 시계 옆에서 시작해 오른쪽 재생 버튼 바로 앞까지 채운다. 양쪽 모두 툴바 칸 사이와 같은 4px(gap-1)로 붙인다(2026-12-17 사용자 지시).
    <div className="mr-1 ml-1 flex min-w-0 flex-1">
      <span className="toolbar-badge flex h-6 w-full min-w-[200px] items-center gap-1.5 bg-[var(--ui-panel)] pl-3 pr-1.5 text-xs font-medium text-ui-muted">
        <input
          type="range"
          min={0}
          max={span}
          step={1}
          value={replay.index}
          onChange={event => replay.seek(Number(event.target.value))}
          aria-label="재생 시각"
          aria-valuetext={timeLabel(replay.shownTime)}
          style={trackStyle}
          className="mr-1.5 h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand)] [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-ui-white [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-ui-white"
        />
        <button
          type="button"
          aria-label={replay.isPlaying ? '재생 멈춤' : '재생'}
          onClick={replay.togglePlay}
          className="toolbar-badge-control flex h-6 w-7 shrink-0 items-center justify-center border-0 bg-[var(--brand-surface)] text-ui-white transition-colors hover:bg-[var(--brand-surface-hover)]"
        >
          {replay.isPlaying ? <PauseIcon className="h-3 w-3" aria-hidden /> : <PlayIcon className="h-3 w-3" aria-hidden />}
        </button>
        <button
          type="button"
          aria-label={`재생 속도 ${replay.speed}배, 눌러서 바꾸기`}
          onClick={replay.cycleSpeed}
          className="flex h-[18px] min-w-[30px] shrink-0 items-center justify-center rounded-[3px] border-0 bg-ui-control px-1.5 text-[11px] font-bold text-ui-text transition-colors hover:bg-ui-control-hover"
        >
          {replay.speed}x
        </button>
      </span>
    </div>
  )
}
