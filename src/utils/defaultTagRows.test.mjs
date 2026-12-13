import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sameSectorTags, tagEntriesOf, tagMapOf, TAG_MARKETS } from './defaultTagRows.ts'

test('태그 칸은 네 나라를 사이트 순서로 둔다', () => {
  assert.deepEqual(TAG_MARKETS, ['korea', 'japan', 'taiwan', 'usa'])
})

test('태그 번호 0~4만 남기고 모르는 값은 버린다', () => {
  assert.deepEqual(tagMapOf({ a: 0, b: 4, c: 5, d: -1, e: 1.5, f: '2', g: null }), { a: 0, b: 4 })
  assert.deepEqual(tagMapOf(null), {})
  assert.deepEqual(tagMapOf([1, 2]), {})
})

test('같은 색끼리 모으고, 색 안에서는 이름 순서로 보여 준다', () => {
  const names = new Map([['k1', '반도체'], ['k2', '은행'], ['k3', '화학'], ['k4', '자동차']])
  const entries = tagEntriesOf(names, { k1: 2, k2: 0, k3: 2, k4: 0, missing: 1 })
  assert.deepEqual(entries.map(entry => [entry.tag, entry.name]), [[0, '은행'], [0, '자동차'], [2, '반도체'], [2, '화학']])
  // 이름을 모르는 태그는 지도도 쓰지 않으므로 빼고, 이름표를 아직 못 받으면 빈 목록이다.
  assert.equal(entries.some(entry => entry.key === 'missing'), false)
  assert.deepEqual(tagEntriesOf(undefined, { k1: 0 }), [])
})

test('태그 묶음은 저장 순서와 상관없이 비교한다', () => {
  assert.equal(sameSectorTags({ a: 0, b: 2 }, { b: 2, a: 0 }), true)
  assert.equal(sameSectorTags({ a: 0 }, { a: 1 }), false)
  assert.equal(sameSectorTags({ a: 0 }, { a: 0, b: 3 }), false)
  assert.equal(sameSectorTags({}, {}), true)
})
