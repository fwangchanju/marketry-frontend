import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAnnouncedHoliday } from './marketHolidays.ts'

test('연말과 새해 첫날의 휴장을 국가마다 미리 안다', () => {
  const closed = date => ['KOREA', 'JAPAN', 'TAIWAN', 'USA'].filter(market => isAnnouncedHoliday(market, date))
  assert.deepEqual(closed('2026-12-30'), [])
  assert.deepEqual(closed('2026-12-31'), ['KOREA', 'JAPAN'])
  assert.deepEqual(closed('2027-01-01'), ['KOREA', 'JAPAN', 'TAIWAN', 'USA'])
  assert.deepEqual(closed('2027-01-18'), ['USA'])
  assert.deepEqual(closed('2027-02-03'), ['TAIWAN'])
})
