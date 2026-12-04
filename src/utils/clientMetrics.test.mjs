import assert from 'node:assert/strict'
import { test } from 'node:test'
import { metricPageFromPath } from './clientMetrics.ts'

test('SECTOR와 STOCK 화면은 따로 센다', () => {
  assert.equal(metricPageFromPath('/sector/korea'), 'SECTOR')
  assert.equal(metricPageFromPath('/sector/usa'), 'SECTOR')
  assert.equal(metricPageFromPath('/stock/japan'), 'STOCK')
  assert.equal(metricPageFromPath('/custom/sector'), 'CUSTOM')
  assert.equal(metricPageFromPath('/map/korea'), 'MAP')
  assert.equal(metricPageFromPath('/admin/stats'), null)
})
