import assert from 'node:assert/strict'
import { test } from 'node:test'
import { krwRateOf } from './exchangeRate.ts'

const dollar = { suffix: 'USD', rateUnit: 1, fallbackKrwRate: 1320 }
const yen = { suffix: 'JPY', rateUnit: 100, fallbackKrwRate: 8.2 }

test('받은 환율로 계산하고 한국 시각을 한국 시가총액 툴팁 양식으로 붙인다', () => {
  // 12/04 22:29 UTC는 한국 12/05(토) 07:29다.
  assert.deepEqual(krwRateOf(dollar, { krwRate: 1318.08, rateTime: '2026-12-04T22:29:29Z' }), { krwRate: 1318.08, rateNote: '2026-12-05 (토) 07:29\n1 USD 당 1,318원' })
})

test('엔은 100 JPY 당 원으로 적는다', () => {
  assert.equal(krwRateOf(yen, { krwRate: 8.18, rateTime: '2026-12-04T22:26:31Z' }).rateNote, '2026-12-05 (토) 07:26\n100 JPY 당 818원')
})

test('환율을 못 받았으면 고정값을 쓴다', () => {
  assert.deepEqual(krwRateOf(yen, undefined), { krwRate: 8.2, rateNote: '100 JPY 당 820원 (고정값)' })
})
