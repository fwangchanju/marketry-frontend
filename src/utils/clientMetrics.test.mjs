import assert from 'node:assert/strict'
import { test } from 'node:test'
import { metricPageFromPath } from './clientMetrics.ts'

test('GROUP과 STOCK 화면은 따로 센다', () => {
  assert.equal(metricPageFromPath('/group/korea'), 'GROUP')
  assert.equal(metricPageFromPath('/group/usa'), 'GROUP')
  assert.equal(metricPageFromPath('/stock/japan'), 'STOCK')
  // 옛 주소는 새 주소로 옮겨진 뒤에 센다.
  assert.equal(metricPageFromPath('/custom/sector'), null)
  assert.equal(metricPageFromPath('/'), 'SUMMARY')
  assert.equal(metricPageFromPath('/map/korea'), 'MAP')
  assert.equal(metricPageFromPath('/calendar/korea'), 'CALENDAR')
  assert.equal(metricPageFromPath('/trend/usa'), 'TREND')
  // 관리자만 여는 화면은 세지 않는다.
  assert.equal(metricPageFromPath('/admin/stats'), null)
  assert.equal(metricPageFromPath('/test/tonight'), null)
})
