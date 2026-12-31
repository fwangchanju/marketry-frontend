import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listOnlySessionOf } from './listOnlySession.ts'

const base = { isPremarket: false, choice: 'daily', isPast: false, isReplaying: false }

test('프리마켓과 애프터마켓 별도만 목록 창을 쓴다', () => {
  assert.equal(listOnlySessionOf({ ...base, isPremarket: true }), '프리마켓')
  assert.equal(listOnlySessionOf({ ...base, choice: 'afterHours' }), '애프터마켓 별도')
})

test('정규장·합산·종가는 하루 선이 있는 창 그대로다', () => {
  assert.equal(listOnlySessionOf(base), null)
  assert.equal(listOnlySessionOf({ ...base, choice: 'close' }), null)
})

test('지난 날짜·기간과 하루 재생 중에는 쓰지 않는다', () => {
  assert.equal(listOnlySessionOf({ ...base, isPremarket: true, isPast: true }), null)
  assert.equal(listOnlySessionOf({ ...base, choice: 'afterHours', isReplaying: true }), null)
})
