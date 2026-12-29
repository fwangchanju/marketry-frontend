// 휠을 한 번 굴리면 한 칸만 옮긴다. 휠과 트랙패드는 한 번 굴려도 이벤트가 여러 개 이어져 오므로, 앞 이벤트와 이만큼 떨어져야 새로 굴린 것으로 본다.
const GESTURE_GAP_MS = 200

// 아래로 굴리면 1(다음), 위로 굴리면 -1(이전), 같은 굴림이 이어지는 중이거나 세로 움직임이 없으면 0이다.
export function wheelStep(deltaY: number, now: number, lastWheelAt: number): -1 | 0 | 1 {
  if (deltaY === 0 || now - lastWheelAt < GESTURE_GAP_MS) return 0
  return deltaY > 0 ? 1 : -1
}

// 지금 항목에서 한 칸 옮긴 항목. 끝에서는 처음으로 돌아간다. 지금 항목이 목록에 없으면(코스피·코스닥 지도) 맨 앞에 있는 것으로 본다.
export function stepItem<T extends { active: boolean }>(items: readonly T[], step: -1 | 1): T {
  const current = Math.max(0, items.findIndex(item => item.active))
  return items[(current + step + items.length) % items.length]
}
