import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moveGesture, startGesture, clampTransform, focusTransform, interpolateTransform, nextWheelScale, panTransform, pinchTransform, MAX_SCALE } from './mapZoom.ts'

const W = 400
const H = 600

test('확대 배율은 1~6배로 제한하고 지도가 영역 밖으로 나가 빈 곳이 보이지 않게 한다', () => {
  assert.deepEqual(clampTransform({ scale: 0.5, x: 50, y: 50 }, W, H), { scale: 1, x: 0, y: 0 })
  assert.equal(clampTransform({ scale: 99, x: 0, y: 0 }, W, H).scale, MAX_SCALE)
  const t = clampTransform({ scale: 2, x: -9999, y: 9999 }, W, H)
  assert.equal(t.x, W - W * 2)
  assert.equal(t.y, 0)
})

test('두 손가락을 벌리면 가운데 아래 지도 위치가 그대로 가운데에 머문다', () => {
  const start = { scale: 1, x: 0, y: 0 }
  const mid = { x: 200, y: 300 }
  const t = pinchTransform(start, 100, mid, 200, mid, W, H)
  assert.equal(t.scale, 2)
  // 기준 위치 (200,300)의 화면 위치 = 200*2 + x = 200 이 되어야 한다.
  assert.equal(200 * t.scale + t.x, 200)
  assert.equal(300 * t.scale + t.y, 300)
})

test('두 손가락 가운데가 움직이면 지도가 함께 이동하고, 오므려도 1배 아래로는 안 간다', () => {
  const start = { scale: 2, x: -100, y: -100 }
  const t = pinchTransform(start, 100, { x: 200, y: 200 }, 100, { x: 250, y: 220 }, W, H)
  assert.equal(t.scale, 2)
  assert.equal(t.x, -50)
  assert.equal(t.y, -80)
  assert.deepEqual(pinchTransform(start, 100, { x: 200, y: 200 }, 1, { x: 200, y: 200 }, W, H), { scale: 1, x: 0, y: 0 })
})

test('한 손가락 이동은 확대한 범위 안에서만 움직인다', () => {
  const start = { scale: 2, x: -100, y: -100 }
  assert.deepEqual(panTransform(start, 30, -20, W, H), { scale: 2, x: -70, y: -120 })
  assert.deepEqual(panTransform(start, 500, 500, W, H), { scale: 2, x: 0, y: 0 })
})

test('휠 한 칸마다 정해진 단계로 커지고 작아지며, 끝에서는 멈춘다', () => {
  const steps = []
  for (let scale = 1; scale !== null; scale = nextWheelScale(scale, true)) steps.push(scale)
  assert.deepEqual(steps, [1, 1.5, 2.25, 3, 4.5, MAX_SCALE])
  assert.equal(nextWheelScale(2.7, true), 3)
  assert.equal(nextWheelScale(2.7, false), 2.25)
  assert.equal(nextWheelScale(1, false), null)
})

test('확대가 움직이는 동안에도 커서 아래 지점이 제자리에 있다', () => {
  const from = { scale: 1.5, x: -60, y: -90 }
  const cursor = { x: 200, y: 300 }
  const to = pinchTransform(from, 1, cursor, 2, cursor, W, H)
  const under = t => [(cursor.x - t.x) / t.scale, (cursor.y - t.y) / t.scale]
  for (const progress of [0, 0.25, 0.5, 0.9, 1]) {
    const [x, y] = under(interpolateTransform(from, to, progress))
    assert.ok(Math.abs(x - under(from)[0]) < 1e-9 && Math.abs(y - under(from)[1]) < 1e-9)
  }
  assert.deepEqual(interpolateTransform(from, to, 1), to)
})

test('검색한 종목은 가운데로 오고, 가장자리 종목은 빈 곳이 보이지 않는 데까지만 온다', () => {
  const t = focusTransform({ x: 600, y: 400, width: 40, height: 40 }, 1200, 700)
  assert.equal(t.scale, 3.5)
  assert.equal(620 * t.scale + t.x, 600)
  assert.equal(420 * t.scale + t.y, 350)
  // 큰 박스도 1.5배, 아주 작은 박스도 최대 배율까지만 키운다.
  assert.deepEqual(focusTransform({ x: 0, y: 0, width: 300, height: 200 }, 1200, 700), { scale: 1.5, x: 0, y: 0 })
  assert.equal(focusTransform({ x: 600, y: 400, width: 5, height: 5 }, 1200, 700).scale, MAX_SCALE)
})

test('한 손가락은 확대한 뒤에만, 조금 넘게 움직였을 때부터 지도를 끈다', () => {
  assert.equal(startGesture([], { scale: 2, x: 0, y: 0 }), null)
  const origin = { x: 100, y: 100 }
  const still = startGesture([origin], { scale: 1, x: 0, y: 0 })
  assert.equal(moveGesture(still, [{ x: 160, y: 100 }], false, W, H), null)
  const zoomed = startGesture([origin], { scale: 2, x: -50, y: -50 })
  assert.equal(moveGesture(zoomed, [{ x: 108, y: 100 }], false, W, H), null)
  assert.deepEqual(moveGesture(zoomed, [{ x: 109, y: 100 }], false, W, H), { scale: 2, x: -41, y: -50 })
  // 이미 끌고 있으면 조금만 움직여도 따라간다.
  assert.deepEqual(moveGesture(zoomed, [{ x: 101, y: 100 }], true, W, H), { scale: 2, x: -49, y: -50 })
})

test('두 손가락은 간격이 벌어진 만큼 가운데를 기준으로 확대한다', () => {
  const start = { scale: 1, x: 0, y: 0 }
  const gesture = startGesture([{ x: 100, y: 100 }, { x: 200, y: 100 }], start)
  assert.deepEqual(gesture, { start, origin: { x: 150, y: 100 }, distance: 100 })
  assert.deepEqual(moveGesture(gesture, [{ x: 50, y: 100 }, { x: 250, y: 100 }], true, W, H), pinchTransform(start, 100, { x: 150, y: 100 }, 200, { x: 150, y: 100 }, W, H))
})
