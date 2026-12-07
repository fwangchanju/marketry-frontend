import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

// 업종·종목 배정·버전·제외 업종 요청은 시장을 꼭 넘긴다(2026-12-07, 공통화 원칙 "시장 없는 요청은 빌드가 막는다").
// 시장의 기본값을 한국으로 두면 일본·미국 화면에서 시장을 빠뜨렸을 때 조용히 한국 분류를 바꾼다. 기본값이 다시 생기면 이 시험이 막는다.
test('분류 시장의 기본값을 한국으로 두지 않는다', () => {
  const found = []
  const walk = dir => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.tsx?$/.test(name)) {
        const text = readFileSync(path, 'utf8')
        if (/:\s*ClassificationMarket\s*=\s*'KOREA'|market\s*\?\?\s*'KOREA'|\{\s*market\s*=\s*'KOREA'/.test(text)) found.push(path)
      }
    }
  }
  walk(join(dirname(fileURLToPath(import.meta.url)), '..'))
  assert.deepEqual(found, [])
})
