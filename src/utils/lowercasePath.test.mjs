import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lowercasePath } from './lowercasePath.ts'

test('대문자가 섞인 주소를 소문자로 바꾼다', () => {
  assert.equal(lowercasePath('/map/taiwan/tPEX'), '/map/taiwan/tpex')
  assert.equal(lowercasePath('/MAP/Korea/KOSPI'), '/map/korea/kospi')
  assert.equal(lowercasePath('/Chart/KOREA'), '/chart/korea')
})

test('차트 주소의 종목 코드는 그대로 둔다', () => {
  assert.equal(lowercasePath('/chart/USA/AAPL'), '/chart/usa/AAPL')
  assert.equal(lowercasePath('/chart/usa/BRK-B'), '/chart/usa/BRK-B')
})
