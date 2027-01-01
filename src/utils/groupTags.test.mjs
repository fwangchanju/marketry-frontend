import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changedGroupTag, groupByTag, groupLinkColor, groupTagKey, groupTagsById, withGroupTag } from './groupTags.ts'

const groups = [{ sectorId: 1, stableKey: 'a' }, { sectorId: 2 }, { sectorId: 3, stableKey: 'c' }, { sectorId: 4, stableKey: 'd' }]

test('고정 이름표가 있으면 이름표로, 없으면 번호로 태그를 저장한다', () => {
  assert.equal(groupTagKey(groups[0]), 'a')
  assert.equal(groupTagKey(groups[1]), 'id:2')
})

test('없는 업종과 모르는 태그 번호는 무시한다', () => {
  assert.deepEqual([...groupTagsById(groups, { a: 0, 'id:2': 99, gone: 1, d: -1 })], [[1, 0]])
})

test('태그를 붙이고 떼도 원래 값은 바뀌지 않는다', () => {
  const tags = { a: 0 }
  assert.deepEqual(withGroupTag(tags, 'c', 2), { a: 0, c: 2 })
  assert.deepEqual(withGroupTag(tags, 'a', null), {})
  assert.deepEqual(tags, { a: 0 })
})

test('같은 태그가 둘 이상일 때만 한 덩어리로 모은다', () => {
  const ids = clusters => clusters.map(cluster => cluster.map(group => group.sectorId))
  assert.deepEqual(ids(groupByTag(groups, new Map([[1, 0], [3, 0], [4, 1]]))), [[1, 3], [2], [4]])
  assert.deepEqual(ids(groupByTag(groups, undefined)), [[1], [2], [3], [4]])
})

test('링크 팝업에서 바꾼 링크만 찾는다(붙이기·옮기기는 새 번호, 떼기는 null, 같으면 없음)', () => {
  const before = new Map([[1, 0], [2, 1]])
  assert.equal(changedGroupTag(before, new Map([[1, 0], [2, 1], [3, 2]])), 2)
  assert.equal(changedGroupTag(before, new Map([[1, 3], [2, 1]])), 3)
  assert.equal(changedGroupTag(before, new Map([[2, 1]])), null)
  assert.equal(changedGroupTag(before, new Map([[1, 0], [2, 1]])), undefined)
  assert.equal(changedGroupTag(undefined, before), undefined)
})

test('그룹명 앞 링크 아이콘 색은 링크가 있을 때만', () => {
  const tags = new Map([[1, 1]])
  assert.equal(groupLinkColor(tags, 1), '#e8862e')
  assert.equal(groupLinkColor(tags, 2), undefined)
  assert.equal(groupLinkColor(undefined, 1), undefined)
})
