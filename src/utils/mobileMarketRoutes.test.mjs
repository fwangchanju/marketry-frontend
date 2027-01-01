import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

test('MOBILE은 MAP → GRAPH → CALENDAR 순서로 돌고, 국가를 바꿔도 보던 페이지에 남는다', async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
  try {
    const { adjacentMobilePage, mobileMarketPath, mobileCalendarPath } = await server.ssrLoadModule('/src/utils/mobileMarketRoutes.ts')
    assert.deepEqual(['MAP', 'GRAPH', 'CALENDAR'].map(page => adjacentMobilePage(page, 'next')), ['GRAPH', 'CALENDAR', 'MAP'])
    assert.deepEqual(['MAP', 'GRAPH', 'CALENDAR'].map(page => adjacentMobilePage(page, 'previous')), ['CALENDAR', 'MAP', 'GRAPH'])
    assert.equal(mobileMarketPath('japan', '/calendar/korea'), '/calendar/japan')
    assert.equal(mobileMarketPath('japan', '/graph/korea'), '/graph/japan')
    assert.equal(mobileMarketPath('usa', '/map/korea'), '/map/usa')
    assert.equal(mobileCalendarPath('taiwan'), '/calendar/taiwan')
  } finally {
    await server.close()
  }
})
