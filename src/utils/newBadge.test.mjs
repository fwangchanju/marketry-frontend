import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isNewBadgeVisible } from './newBadge.ts'

test('NEW는 끝나는 날 한국 시각 자정 전까지만 보인다', () => {
  assert.equal(isNewBadgeVisible('2027-01-06', Date.parse('2027-01-06T23:59:00+09:00')), true)
  assert.equal(isNewBadgeVisible('2027-01-06', Date.parse('2027-01-07T00:00:00+09:00')), false)
  assert.equal(isNewBadgeVisible('2027-01-06', Date.parse('2026-12-23T12:00:00+09:00')), true)
  assert.equal(isNewBadgeVisible('잘못된 날짜', Date.parse('2026-12-23T12:00:00+09:00')), false)
})
