import assert from 'node:assert/strict'
import test from 'node:test'
import { koreaTimeHelp } from './koreaTimeHelp.ts'

test('대만은 1시간, 미국은 서머타임에 13시간·아니면 14시간 늦다', () => {
  assert.equal(koreaTimeHelp('TAIWAN', '2026-12-29T11:00:00'), '~~한국 12:00~~')
  assert.equal(koreaTimeHelp('USA', '2026-12-29T09:35:00'), '~~한국 23:35~~')
  assert.equal(koreaTimeHelp('USA', '2026-12-28T16:00:00'), '~~한국 06:00~~')
  assert.equal(koreaTimeHelp('USA', '2026-07-15T09:35:00'), '~~한국 22:35~~')
})

test('시차가 없는 일본과 시각이 없을 때는 넣지 않는다', () => {
  assert.equal(koreaTimeHelp('JAPAN', '2026-12-29T11:00:00'), null)
  assert.equal(koreaTimeHelp('TAIWAN', null), null)
})
