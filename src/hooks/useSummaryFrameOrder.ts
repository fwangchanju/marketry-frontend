import { KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { GROUP_CHANGE_FRAME, MARKET_MAP_FRAME, SUMMARY_FRAME_TITLES } from '@/utils/summaryFrames'

const SUMMARY_FRAME_ORDER_KEY = 'summary.frameOrder'
const DEFAULT_SUMMARY_FRAME_ORDER: string[] = [...SUMMARY_FRAME_TITLES]
const LEGACY_TITLES: Partial<Record<string, string>> = {
  '시장 지도': MARKET_MAP_FRAME.title,
  '요약 지도': MARKET_MAP_FRAME.title,
  '업종 지도': MARKET_MAP_FRAME.title,
  '그룹 등락률 (%)': GROUP_CHANGE_FRAME.title,
}

// SUMMARY 두 틀의 순서를 기억하고 끌어서 바꾸는 부분. 한국·일본·미국 SUMMARY가 같은 값과 같은 동작을 쓴다.
export function useSummaryFrameOrder() {
  const frameSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const [summaryFrameOrder, setSummaryFrameOrder] = useLocalPersistedState(SUMMARY_FRAME_ORDER_KEY, DEFAULT_SUMMARY_FRAME_ORDER)
  // 예전 이름으로 저장된 순서도 지금 이름의 같은 자리로 읽는다.
  const savedSummaryFrameOrder = summaryFrameOrder.map(title => LEGACY_TITLES[title] ?? title)
  const safeSummaryFrameOrder = [
    ...savedSummaryFrameOrder.filter((title, index) => DEFAULT_SUMMARY_FRAME_ORDER.includes(title) && savedSummaryFrameOrder.indexOf(title) === index),
    ...DEFAULT_SUMMARY_FRAME_ORDER.filter(title => !savedSummaryFrameOrder.includes(title)),
  ]
  const handleFrameDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = safeSummaryFrameOrder.indexOf(String(active.id))
    const to = safeSummaryFrameOrder.indexOf(String(over.id))
    if (from >= 0 && to >= 0) setSummaryFrameOrder(arrayMove(safeSummaryFrameOrder, from, to))
  }
  const orderFrames = <T extends { title: string }>(frames: T[]): T[] =>
    [...frames].sort((a, b) => safeSummaryFrameOrder.indexOf(a.title) - safeSummaryFrameOrder.indexOf(b.title))
  return { frameSensors, safeSummaryFrameOrder, handleFrameDragEnd, orderFrames }
}
