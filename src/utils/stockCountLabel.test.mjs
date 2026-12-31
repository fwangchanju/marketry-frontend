import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatStockCountLabel, stockCountHintOf } from './stockCountLabel.ts'

test('종목 수 라벨은 두 값 모두 쉼표를 붙인다', () => {
  assert.equal(formatStockCountLabel(123, 456), '123/456종목')
  assert.equal(formatStockCountLabel(1234, 5678), '1,234/5,678종목')
  assert.equal(formatStockCountLabel(0, 0), '0/0종목')
})

test('종목 수 설명은 미국은 고르는 기준, 한국은 거래 정지 종목 수다', () => {
  assert.match(stockCountHintOf('USA', null), /거래대금 200위/)
  assert.equal(stockCountHintOf('KOREA', 113), '거래 정지 113종목 제외')
  assert.equal(stockCountHintOf('KOREA', 0), undefined)
  for (const market of ['JAPAN', 'TAIWAN']) assert.equal(stockCountHintOf(market, null), undefined)
})
