import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFlowSlotStore, flowScale, lastPointAt, spreadLabels, timeTicks, fillRows } from './flowCompare.ts'

test('범위에는 늘 0%가 있고 눈금은 0%를 빼고 6칸을 넘지 않는다', () => {
  const up = flowScale([[1, 3], [null, 5]])
  assert.ok(up.low < 0 && up.high > 5)
  assert.deepEqual(up.ticks, [1, 2, 3, 4, 5])
  assert.deepEqual(flowScale([[-0.3, 0.3]]).ticks, [-0.2, 0.2])
  assert.ok(flowScale([[29.9, -29.9]]).ticks.length <= 6)
  assert.ok(Number.isFinite(flowScale([]).high))
})

test('값이 없는 시각은 그 앞의 마지막 값을 쓴다', () => {
  assert.deepEqual(lastPointAt([1, null, 3], 1), { slot: 0, value: 1 })
  assert.deepEqual(lastPointAt([1, 2], 9), { slot: 1, value: 2 })
  assert.equal(lastPointAt([null, 2], 0), null)
})

test('이름표는 간격을 지키며 범위 안에 둔다', () => {
  assert.deepEqual(spreadLabels([50, 52, 200], 30, 10, 300), [50, 80, 200])
  assert.deepEqual(spreadLabels([290, 295], 30, 10, 300), [270, 300])
})

test('가로축에는 첫 시각과 정각만 겹치지 않게 적는다', () => {
  const labels = ['09:30', '09:55', '10:00', '10:30', '11:00', '12:00']
  assert.deepEqual(timeTicks(labels, slot => slot * 20, 50, 1000), [0, 4])
  assert.deepEqual(timeTicks(labels, slot => slot * 100, 50, 1000), [0, 2, 4, 5])
  assert.deepEqual(timeTicks(labels, slot => slot * 100, 50, 450), [0, 2, 4])
})

test('점선 칸은 바뀔 때만 알린다', () => {
  const store = createFlowSlotStore()
  let count = 0
  const stop = store.subscribe(() => { count += 1 })
  store.set(3)
  store.set(3)
  store.set(null)
  stop()
  store.set(5)
  assert.equal(count, 2)
  assert.equal(store.get(), 5)
})

test('마감 시각은 자리가 좁으면 앞의 시각을 빼고 적는다', () => {
  const labels = ['17:00', '18:00', '19:00', '20:00']
  assert.deepEqual(timeTicks(labels, slot => slot * 40, 52, 120), [0, 3])
  assert.deepEqual(timeTicks(labels, slot => slot * 60, 52, 180), [0, 1, 2, 3])
  // 아직 축 끝에 오지 않은 장중 시각은 앞의 시각을 밀어내지 않는다.
  assert.deepEqual(timeTicks(labels, slot => slot * 40, 52, 400), [0, 2])
})

test('자료가 한 칸 빠져 조금 좁은 시간도 시각을 빼지 않는다', () => {
  // 한 시간 53px, 15시와 16시 사이만 48px.
  const at = [0, 53, 101, 154, 207]
  const labels = ['14:00', '15:00', '16:00', '17:00', '18:00']
  assert.deepEqual(timeTicks(labels, slot => at[slot], 52, 400), [0, 1, 2, 3, 4])
  // 첫 시각이 정각이 아니면 바로 뒤 정각과 겹치지 않게 뺀다.
  assert.deepEqual(timeTicks(['09:30', '10:00', '11:00', '12:00'], slot => [0, 27, 82, 137][slot], 52, 400), [0, 2, 3])
})

test('목록의 줄은 그룹 수와 창 높이에 관계없이 아래까지 찬다', () => {
  for (const height of [264, 589, 722, 852, 872, 1072, 1400]) {
    for (const rowCount of [1, 9, 18, 30, 60, 150]) {
      const { rowHeight, rows } = fillRows(height, rowCount)
      assert.ok(Math.abs(rowHeight * rows - height) < 0.001)
      assert.ok(rowHeight >= 26 && rowHeight <= 46.5, `${height}/${rowCount}: ${rowHeight}`)
    }
  }
  assert.equal(fillRows(872, 9).rows, 19)
  assert.equal(fillRows(722, 18).rows, 18)
})
