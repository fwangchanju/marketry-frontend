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

const LABEL_WIDTH = 46
const LABEL_HEIGHT = 18

// 마우스가 있는 줄의 선 위쪽 끝. 같은 칸의 선은 왼쪽 끝이 같다. 줄 위쪽 여백(5px)에 있어도 그 줄로 본다.
function hoveredChartTop(container: Element, chartLeft: number, mouseY: number): number | null {
  const charts = [...container.querySelectorAll('svg[preserveAspectRatio="none"]')].map(svg => svg.getBoundingClientRect()).filter(rect => Math.abs(rect.left - chartLeft) < 1 && rect.top - 6 <= mouseY)
  return charts.length > 0 ? Math.max(...charts.map(rect => rect.top)) : null
}

function scrollBottomOf(element: HTMLElement): number {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/auto|scroll|hidden/.test(getComputedStyle(parent).overflowY)) return parent.getBoundingClientRect().bottom
  }
  return Infinity
}

// area는 점선이 놓인 부모(relative)의 자리, top·bottom은 화면 좌표다. 스크롤로 아래가 가려지면 보이는 데까지만 긋는다.
// mouseY는 마우스가 있는 칸에만 준다. null이면 점선만 세우고 시각은 숨긴다.
export function placeFlowCursor(line: HTMLElement, { area, chart, slot, slotCount, label, mouseY, top, bottom }: { area: DOMRect; chart: DOMRect; slot: number; slotCount: number; label: string; mouseY: number | null; top: number; bottom: number }) {
  line.style.left = `${Math.round(chart.left - area.left + (slot / (slotCount - 1)) * chart.width)}px`
  line.style.top = `${top - area.top}px`
  line.style.height = `${Math.min(bottom, scrollBottomOf(line)) - top}px`
  line.style.display = 'block'
  const badge = line.firstElementChild
  if (!(badge instanceof HTMLElement)) return
  const chartTop = mouseY === null || !line.parentElement ? null : hoveredChartTop(line.parentElement, chart.left, mouseY)
  badge.style.display = chartTop === null ? 'none' : ''
  if (chartTop === null) return
  badge.textContent = label
  // 배지를 선 바로 위에 두어 보고 있는 선을 가리지 않고 마우스 화살표에도 가려지지 않는다. 가로는 점선 가운데이고, 양 끝에서는 이름과 등락률을 가리지 않게 선 폭 안에 둔다.
  const x = (slot / (slotCount - 1)) * chart.width
  badge.style.top = `${chartTop - LABEL_HEIGHT - top}px`
  badge.style.left = `${Math.min(Math.max(x - LABEL_WIDTH / 2, 0), chart.width - LABEL_WIDTH) - x}px`
}

export function hideFlowCursor(line: HTMLElement | null) {
  if (line) line.style.display = 'none'
}
