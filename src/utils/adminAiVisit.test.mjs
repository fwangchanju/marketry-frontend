import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAdminAiTag } from './adminAiVisit.ts'
import { botDays } from './botGroups.ts'

test('뮤즈·피클과 ai-로 시작하는 꼬리표만 관리자 AI다', () => {
  assert.deepEqual(['muse', 'Pickle', 'ai-duet', 'museum', 'ai-', 'naver', null].map(isAdminAiTag), [true, true, true, false, false, false, false])
})

test('봇 접속은 관리자 AI를 기타와 나눠 센다', () => {
  const rows = [{ date: '2026-12-29', name: 'admin-ai', visits: 3 }, { date: '2026-12-29', name: 'curl', visits: 2 }]
  assert.deepEqual(botDays([{ date: '2026-12-29', visits: 5, headless: 0 }], rows), [{ date: '2026-12-29', counts: { adminAi: 3, other: 2 } }])
})
