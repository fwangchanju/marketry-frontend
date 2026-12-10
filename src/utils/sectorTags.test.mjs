import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupByTag, sectorTagKey, sectorTagsById, withSectorTag } from './sectorTags.ts'

const sectors = [{ sectorId: 1, stableKey: 'a' }, { sectorId: 2 }, { sectorId: 3, stableKey: 'c' }, { sectorId: 4, stableKey: 'd' }]

test('고정 이름표가 있으면 이름표로, 없으면 번호로 태그를 저장한다', () => {
  assert.equal(sectorTagKey(sectors[0]), 'a')
  assert.equal(sectorTagKey(sectors[1]), 'id:2')
})

test('없는 업종과 모르는 태그 번호는 무시한다', () => {
  assert.deepEqual([...sectorTagsById(sectors, { a: 0, 'id:2': 99, gone: 1, d: -1 })], [[1, 0]])
})

test('태그를 붙이고 떼도 원래 값은 바뀌지 않는다', () => {
  const tags = { a: 0 }
  assert.deepEqual(withSectorTag(tags, 'c', 2), { a: 0, c: 2 })
  assert.deepEqual(withSectorTag(tags, 'a', null), {})
  assert.deepEqual(tags, { a: 0 })
})

test('같은 태그가 둘 이상일 때만 한 덩어리로 모은다', () => {
  const ids = groups => groups.map(group => group.map(sector => sector.sectorId))
  assert.deepEqual(ids(groupByTag(sectors, new Map([[1, 0], [3, 0], [4, 1]]))), [[1, 3], [2], [4]])
  assert.deepEqual(ids(groupByTag(sectors, undefined)), [[1], [2], [3], [4]])
})
