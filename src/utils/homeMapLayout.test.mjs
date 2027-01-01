import assert from 'node:assert/strict'
import { test } from 'node:test'
import { homeMapLayout } from './homeMapLayout.ts'

test('큰 그룹부터 왼쪽 위에 놓고 면적은 시가총액에 비례한다', () => {
  const boxes = homeMapLayout([{ name: '작음', marketValue: 100 }, { name: '큼', marketValue: 300 }], 400, 200)
  assert.deepEqual(boxes.map(box => box.group.name), ['큼', '작음'])
  assert.equal(boxes[0].x, 0)
  assert.equal(boxes[0].y, 0)
  const ratio = (boxes[0].width * boxes[0].height) / (boxes[1].width * boxes[1].height)
  assert.ok(Math.abs(ratio - 3) < 0.1)
})

test('크기를 재기 전이거나 시가총액이 없으면 그리지 않는다', () => {
  assert.deepEqual(homeMapLayout([{ marketValue: 1 }], 0, 200), [])
  assert.deepEqual(homeMapLayout([{ marketValue: 0 }], 400, 200), [])
})
