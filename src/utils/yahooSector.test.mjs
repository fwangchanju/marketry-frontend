import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { sectorTaxonomyOf } from './yahooSector.ts'

test('미국과 일본은 같은 11개 대분류로 모인다', () => {
  const namesOf = file => {
    const stocks = JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'))
    return [...new Set(Object.values(sectorTaxonomyOf(stocks).classifications).map(item => item.sector))].sort()
  }
  assert.equal(namesOf('usaStocks').length, 11)
  assert.deepEqual(namesOf('usaStocks'), namesOf('japanStocks'))
})

test('거래소 칸의 대분류: 일본·미국 모든 종목이 11개 섹터 중 하나에 들어간다', () => {
  for (const file of ['japanStocks', 'usaStocks']) {
    const stocks = JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'))
    const { categories, classifications } = sectorTaxonomyOf(stocks)
    const names = categories.map(category => category.name)
    assert.equal(new Set(names).size, 12)
    for (const stock of stocks) {
      assert.notEqual(classifications[stock.code].sector, '미분류')
      assert.ok(names.includes(classifications[stock.code].sector))
    }
  }
})

test('거래소 칸의 업종 번호는 저장에 쓰이므로 바뀌지 않는다', () => {
  assert.deepEqual(sectorTaxonomyOf([]).categories.map(category => category.name), ['소재', '통신·미디어', '경기 소비재', '필수 소비재', '에너지', '금융', '헬스케어', '산업재', '부동산', '기술', '유틸리티', '미분류'])
})

test('모르는 섹터는 미분류로 둔다', () => {
  assert.equal(sectorTaxonomyOf([{ code: 'X', sector: 'New' }]).classifications.X.sector, '미분류')
})
