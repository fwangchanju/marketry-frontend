import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

// 화면마다 로딩·실패 안내를 직접 적으면 자리와 모양이 제각각이 된다(2026-10-14, 2026-12-16에 되풀이됨).
// 안내는 LoadState.tsx의 부품으로만 그린다. 아래는 화면 안내가 아닌 글자다.
const COMPONENT_FILES = new Set(['LoadState.tsx', 'Spinner.tsx'])
const ALLOWED = [
  ['MarketryPublishControls.tsx', "appAlert('이전 버전 목록을 불러오지 못했습니다.'"], // 팝업
  ['SettingsPanel.tsx', "appAlert('저장된 설정을 아직 불러오지 못했습니다."], // 팝업
  ['TelegramImageSettings.tsx', "loadState === 'loading' ? '불러오는 중'"], // 버튼 글자
  ['SnapshotMap.tsx', 'INDEX_OUTSIDE_REGULAR_REASON'], // 지수 비교를 못 쓰는 이유 설명
]
const WORDS = /불러오지 못|불러오는 중|불러오기에 실패|불러올 수 없|로딩 중/

export function findDirectNotices(name, text) {
  const code = text.replace(/\/\*[\s\S]*?\*\//g, block => block.replace(/[^\n]/g, ''))
  return code.split('\n').flatMap((line, index) => {
    if (/^\s*\/\//.test(line)) return []
    const isDirect = WORDS.test(line) || /<MainAreaLoading><Spinner/.test(line) || /<Spinner[^>]*errorMessage="/.test(line)
    if (!isDirect || ALLOWED.some(([file, snippet]) => file === name && line.includes(snippet))) return []
    return [index + 1]
  })
}

test('직접 적은 로딩·실패 안내를 찾아낸다', () => {
  assert.deepEqual(findDirectNotices('A.tsx', '<p>목록을 불러오지 못했습니다.</p>'), [1])
  assert.deepEqual(findDirectNotices('A.tsx', '\n<p>불러오는 중입니다.</p>'), [2])
  assert.deepEqual(findDirectNotices('A.tsx', '<Spinner errorMessage="실패" onRetry={retry} />'), [1])
  assert.deepEqual(findDirectNotices('A.tsx', '// 불러오는 중\n{/* 불러오지 못했을 때 */}\n<MainLoadError onRetry={retry} />'), [])
})

test('로딩·실패 안내는 LoadState.tsx의 부품으로만 그린다', () => {
  const found = []
  const walk = dir => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry)
      if (statSync(path).isDirectory()) walk(path)
      else if (entry.endsWith('.tsx') && !COMPONENT_FILES.has(entry)) {
        for (const line of findDirectNotices(basename(path), readFileSync(path, 'utf8'))) found.push(`${path}:${line}`)
      }
    }
  }
  walk(join(dirname(fileURLToPath(import.meta.url)), '..'))
  assert.deepEqual(found, [], '로딩·실패 안내는 LoadState.tsx의 MainLoading·MainLoadError·LoadErrorLogo·LoadNote를 쓴다')
})
