import assert from 'node:assert/strict'
import { test } from 'node:test'
import { homeMapLabelPx, homeMapLayout } from './homeMapLayout.ts'

test('큰 그룹부터 왼쪽 위에 놓고 면적은 박스 크기 값에 비례한다', () => {
  const boxes = homeMapLayout([{ name: '작음', boxSize: 100 }, { name: '큼', boxSize: 300 }], 400, 200)
  assert.deepEqual(boxes.map(box => box.group.name), ['큼', '작음'])
  assert.equal(boxes[0].x, 0)
  assert.equal(boxes[0].y, 0)
  const ratio = (boxes[0].width * boxes[0].height) / (boxes[1].width * boxes[1].height)
  assert.ok(Math.abs(ratio - 3) < 0.1)
})

test('링크가 같은 그룹은 사이에 다른 그룹이 끼지 않게 모은다', () => {
  const sizes = [40, 30, 20, 10, 8, 6]
  const boxes = homeMapLayout(sizes.map((boxSize, index) => ({ name: String(index), boxSize, link: index === 0 || index === 5 ? 1 : null })), 400, 300)
  const linked = boxes.filter(box => box.group.link === 1)
  const left = Math.min(...linked.map(box => box.x)), top = Math.min(...linked.map(box => box.y))
  const right = Math.max(...linked.map(box => box.x + box.width)), bottom = Math.max(...linked.map(box => box.y + box.height))
  assert.equal(boxes.length, 6)
  assert.equal((right - left) * (bottom - top), linked.reduce((sum, box) => sum + box.width * box.height, 0))
})

test('크기를 재기 전이거나 박스 크기 값이 없으면 그리지 않는다', () => {
  assert.deepEqual(homeMapLayout([{ boxSize: 1 }], 0, 200), [])
  assert.deepEqual(homeMapLayout([{ boxSize: 0 }], 400, 200), [])
})

test('지도 글자는 처음 13px, 확대하면 15px까지이고 좁은 상자에서는 10px까지 줄인다', () => {
  const widthAt = size => size * 3
  assert.equal(homeMapLabelPx(widthAt, 200, 200, 1), 13)
  assert.equal(homeMapLabelPx(widthAt, 200, 200, 1.5), 14)
  assert.equal(homeMapLabelPx(widthAt, 200, 200, 6), 15)
  assert.equal(homeMapLabelPx(widthAt, 42, 200, 1), 11)
  assert.equal(homeMapLabelPx(widthAt, 30, 200, 1), null)
  assert.equal(homeMapLabelPx(widthAt, 200, 20, 1), null)
})
