// 하루 흐름 선 위에 마우스를 올린 시각의 세로 점선(2026-12-24 사용자 결정). COMPARE와 PC GRAPH가 같이 쓴다.
// 움직일 때마다 표를 다시 그리지 않게 점선의 자리만 바로 바꾼다.

// 마우스 가로 자리에서 가장 가까운 5분 칸(0부터). 선이 그려진 범위 밖이면 null이다.
export function flowSlotAt(clientX: number, chart: { left: number; right: number; width: number }, slotCount: number): number | null {
  if (slotCount < 2 || chart.width <= 0 || clientX < chart.left || clientX > chart.right) return null
  return Math.round(((clientX - chart.left) / chart.width) * (slotCount - 1))
}

// 칸마다 보일 시각(HH:mm). 마지막 칸은 시계에 보이는 마감 시각을 쓴다(한국 15:35 저장분은 15:30).
export function flowSlotLabels(replay: { times: readonly string[]; lastShownTime: string } | null): string[] {
  if (!replay) return []
  return replay.times.map((time, index) => (index === replay.times.length - 1 ? replay.lastShownTime : time).slice(11, 16))
}

function scrollBottomOf(element: HTMLElement): number {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/auto|scroll|hidden/.test(getComputedStyle(parent).overflowY)) return parent.getBoundingClientRect().bottom
  }
  return Infinity
}

// area는 점선이 놓인 부모(relative)의 자리, top·bottom은 화면 좌표다. 스크롤로 아래가 가려지면 보이는 데까지만 그어 시각이 늘 보인다.
export function placeFlowCursor(line: HTMLElement, { area, chart, slot, slotCount, label, top, bottom }: { area: DOMRect; chart: DOMRect; slot: number; slotCount: number; label: string; top: number; bottom: number }) {
  line.style.left = `${Math.round(chart.left - area.left + (slot / (slotCount - 1)) * chart.width)}px`
  line.style.top = `${top - area.top}px`
  line.style.height = `${Math.min(bottom, scrollBottomOf(line)) - top}px`
  line.style.display = 'block'
  if (line.firstElementChild) line.firstElementChild.textContent = label
}

export function hideFlowCursor(line: HTMLElement | null) {
  if (line) line.style.display = 'none'
}
