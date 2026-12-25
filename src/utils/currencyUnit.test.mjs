import assert from 'node:assert/strict'
import test from 'node:test'
import { priceNumber } from './currencyUnit.ts'

test('달러 가격은 소수점 두 자리로 맞춘다', () => {
  assert.deepEqual([279.2, 87.3, 424.25, 1050].map(value => priceNumber(value, 'USD')), ['279.20', '87.30', '424.25', '1,050.00'])
})

test('다른 통화의 가격 표기는 그대로다', () => {
  assert.equal(priceNumber(183700, '원'), '183,700')
  assert.equal(priceNumber(2480.5, 'JPY'), '2,480.5')
  assert.equal(priceNumber(1085, 'TWD'), '1,085')
})
