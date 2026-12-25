// 종목 박스 안 글자를 박스 크기에 맞춘다. 말줄임표나 잘린 글자는 만들지 않는다.
// 이름은 한 줄·두 줄 각각 들어가는 가장 큰 글자 크기를 구해, 두 줄이 더 크게 쓸 수 있을 때만 두 줄로 나눈다(균형 있게). 둘 다 안 들어가면 글자를 MIN_FONT(10px)까지 줄이고,
// 그래도 안 되면 이름과 등락률 모두 그리지 않는다(등락률만 남기지 않는다). 설정에서 등락률만 고른 경우에만 등락률만 보여 주고, 폭에 안 들어가면 MIN_FONT까지 줄이다 안 되면 그리지 않는다.
import { useSyncExternalStore } from 'react'
import { TAIWAN_LABEL_SPLITS } from './taiwanLabelBreaks.ts'
import { USA_LABEL_SPLITS } from './usaLabelBreaks.ts'

export const MIN_FONT = 10
export const LABEL_LINE_HEIGHT = 1.25
export const RATE_FONT_SCALE = 0.85
// 박스 넓이(가로·세로의 기하평균)에 맞춘 글자 크기 — 넓이가 같으면 박스 모양이 달라도 글자가 비슷하다(60→12px … 300 이상→32px, 제곱근 곡선).
// 박스 넓이는 이미 시총 반영 비율을 담고 있어서, 비율을 바꿔도 박스와 글자의 관계는 그대로다. 짧은 변 기준(짧은 변 ÷ 5)만으로는 가로로 긴 박스가 여유가 있어도 작게 보였다.
// 높이의 90% 안에 한 줄(등락률을 보이면 그 줄까지)이 들어가는 크기를 넘지 않는다. 출발값만 키우고 폭에 안 들어가면 fitStockLabel이 지금처럼 줄인다.
const FIT_MAX_FONT = 32
export function stockFitBaseFontPx(width: number, height: number, withRate: boolean): number {
  const maxFont = FIT_MAX_FONT
  // 짧은 변 기준 출발값(짧은 변 ÷ 5)도 상한을 32px로 둔다.
  const base = Math.max(12, Math.min(maxFont, Math.min(width, height) / 5))
  const span = Math.sqrt(width * height)
  const byArea = span > 300
    ? maxFont
    : 12 + (FIT_MAX_FONT - 12) * Math.sqrt(Math.max((span - 60) / 240, 0))
  const byHeight = (height - 2) * 0.9 / (LABEL_LINE_HEIGHT * (withRate ? 1 + RATE_FONT_SCALE : 1))
  const grown = Math.min(byArea, byHeight)
  // 키운 값은 0.5px 단위로 내린다 — fitStockLabel이 0.5px씩 줄여 가며 최솟값(10px·11px)에 닿아야 하는데, 어중간한 출발값이면 최솟값을 건너뛰어 작은 박스의 글자가 사라진다.
  return grown > base ? Math.floor(grown * 2) / 2 : base
}
// 이름 양옆 여백(px-1 = 4px씩)과 테두리(1px씩), 등락률 쪽은 테두리와 여유 1px씩.
const NAME_SIDE = 10
const RATE_SIDE = 4
const FONT_FAMILY = 'Pretendard, "Noto Sans KR", system-ui, sans-serif'

let ctx: CanvasRenderingContext2D | null | undefined
// 100px 기준 글자 폭 — 크기는 선형으로 늘리고 줄인다. 글꼴이 로드되면 비운다.
const widthCache = new Map<string, number>()
let fontsVersion = 0
const listeners = new Set<() => void>()
let fontsHooked = false

function hookFonts() {
  if (fontsHooked || typeof document === 'undefined' || !document.fonts) return
  fontsHooked = true
  document.fonts.addEventListener('loadingdone', () => {
    widthCache.clear()
    fontsVersion += 1
    listeners.forEach(listener => listener())
  })
}

function subscribe(listener: () => void) {
  hookFonts()
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

// 글꼴이 늦게 로드돼 글자 폭이 달라질 때 박스가 다시 계산되도록 하는 값.
export function useFontsVersion(): number {
  return useSyncExternalStore(subscribe, () => fontsVersion, () => 0)
}

function width100(text: string): number {
  const cached = widthCache.get(text)
  if (cached !== undefined) return cached
  if (ctx === undefined) {
    ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
    if (ctx) ctx.font = `400 100px ${FONT_FAMILY}`
  }
  let value: number
  if (ctx) {
    value = ctx.measureText(text).width
  } else {
    // 캔버스를 못 쓰면 영문·숫자 0.6em, 그 밖에는 1em으로 어림한다.
    value = Array.from(text).reduce((sum, ch) => sum + (ch.charCodeAt(0) < 128 ? 60 : 100), 0)
  }
  widthCache.set(text, value)
  return value
}

function textWidth(text: string, size: number): number {
  return width100(text) * size / 100
}

// 이름 앞에 오는 그룹사·브랜드 이름 — 이 뒤에서 줄을 나눈다(한화/비전, 삼성/전기, 롯데/쇼핑). 영문 접두어가 앞에 붙은 이름(HD현대/건설기계)도 맞춘다.
const GROUP_PREFIXES = [
  '삼성', '현대', '롯데', '한화', '두산', '포스코', '한진', '효성', '코오롱', '신세계', '대한', '대우', '한솔', '동국', '동원', '동양', '세아', '금호',
  '카카오', '에코프로', '미래에셋', '키움', '유진', '대신', '교보', '메리츠', '하나', '신한', '우리', '한국', '부국', '한양', '아모레', '이수', '현대차', '서울', '한미', '삼양', '삼천리', '태광',
  '아시아나', '파마', '서진', '셀트리온', '경동', '비에이치', '제주', '쌍용', '한라', '녹십자', '영원', '대웅', '일진', '가온', '한온', '한전', '고려', '보령', '일동', '동서', '종근당', '하림',
  '주성', '동진', '해성', '원익', '파크', '리노', '티씨', '케이씨', '피에스케이', '이오', '삼화',
]
const isAsciiChar = (ch: string) => /[\x21-\x7E]/.test(ch)

function groupSplitPositions(chars: string[], prefixes: readonly string[] = GROUP_PREFIXES): number[] {
  let lead = 0
  while (lead < chars.length && isAsciiChar(chars[lead])) lead += 1
  const rest = chars.slice(lead).join('')
  const positions: number[] = []
  for (const prefix of prefixes) {
    const length = Array.from(prefix).length
    if (rest.startsWith(prefix) && Array.from(rest).length > length) positions.push(lead + length)
  }
  return positions
}

// 이름 끝에 붙는 흔한 기업·업종 단어 — 이 단어 앞에서 줄을 나눈다(인제니아/테라퓨틱스, 넥슨/게임즈, 선익/시스템). 회사마다 일일이 적지 않아도 되게 하는 목록이다.
// 앞부분이 2글자 이상일 때만 쓰고, 이름 끝과 맞는 가장 긴 단어 하나만 본다. 글자 수 차이 제한은 그룹명 뒤와 같다.
const DESCRIPTOR_WORDS = [
  '테라퓨틱스', '노믹스', '게임즈', '데이타', '데이터', '네오룩스', '시스템즈', '시스템', '솔루션즈', '솔루션', '테크놀로지', '인더스트리즈', '인더스트리',
  '엔터테인먼트', '엔터', '네트웍스', '글로벌', '코리아', '인터내셔널', '코퍼레이션', '컴퍼니', '바이오', '제약', '약품', '파마', '헬스케어', '메디칼', '메디컬', '사이언스',
  '증권', '소프트웨어', '소프트', '정보통신', '일렉트릭', '에너지', '머티리얼즈', '머티리얼', '로보틱스', '디스플레이', '반도체', '엔지니어링', '이엔씨', '콘덴서', '스마트', '마트', '신소재',
].sort((a, b) => b.length - a.length)

// 일본 종목명(일본어 이름을 한글로 읽어 쓴 사명) 전용 규칙 — 한국 종목에는 쓰지 않는다. 앞쪽 그룹·지역 이름 뒤와 끝쪽 업종 단어 앞에서 줄을 나눈다(미쓰비시/상사, 도쿄/일렉트론, 신에츠/화학).
// 한국 목록과 섞지 않는 이유는 한국 종목의 줄 나눔이 달라지지 않게 하려는 것이다.
// 'group'은 종목이 아니라 그룹 이름(MAP 그룹 보기)이다.
export type LabelMarket = 'korea' | 'japan' | 'usa' | 'taiwan' | 'group'
const JAPAN_GROUP_PREFIXES = [
  '미쓰비시', '미쓰이', '스미토모', '도쿄', '동일본', '서일본', '일본', '도카이', '간사이', '주부', '후지', '닛산', '닛폰', '다이이치', '다이이찌', '다이와', '다이닛폰',
  '시즈오카', '후쿠오카', '요코하마', '도큐', '가와사키', '이세탄', '세키스이', '재팬', '도요타', '마루', '오사카', '신에츠', '요코가와', '야스카와',
]
const JAPAN_DESCRIPTOR_WORDS = [
  '자동차', '상사', '물산', '쯔우쇼', '중공업', '공업', '제작소', '화학', '제약', '제강', '제철', '제분', '양조', '제지', '전기', '전력', '가스', '철도', '전철', '해운', '상선', '기선',
  '항공', '은행', '부동산', '건설', '식품', '증권', '보험', '일렉트론', '일렉트릭', '인쇄', '시멘트', '고무', '광산', '금속', '석유', '개발', '토바코', '연구소', '파이낸셜', '인슈어런스', '금융',
].sort((a, b) => b.length - a.length)

// 일본 종목명 중 그룹명·업종 단어 규칙으로는 뜻대로 나눌 수 없는 이름의 줄 나눌 자리(앞 줄의 글자 수). 2026-11-13에 사용자가 확정했다.
const JAPAN_FIXED_SPLITS: Record<string, number> = {
  소프트뱅크그룹: 5, 오리엔탈랜드: 4, 세븐일레븐: 2, 이데미츠코산: 4, 베이커런트: 2, 히타치건설기계: 3, 트렌드마이크로: 3, 크레디트세존: 4, 사이버에이전트: 3, 다카시마야: 4, 레이저텍: 3,
  // 2026-12-25 시가총액 상위 500개로 늘리며 더한 이름.
  캐논마케팅재팬: 2, 야마자키제빵: 4, 재팬리얼에스테이트: 2, 오빅비즈니스: 2, 오픈하우스: 2, 도에이애니메이션: 3, 스미토모베이클라이트: 4, 코카콜라재팬: 4, 도요세이칸: 2,
  노무라부동산리츠: 3, 하모닉드라이브: 3, 스카이퍼펙트JSAT: 6, 유나이티드어반: 5, 도요타이어: 2, 인빈시블리츠: 4, 마루가메제면: 4, 코스모스약품: 4, 이와타니산업: 4,
  모리나가유업: 4, 일본석유자원: 2, 라운드원: 3, 교리쓰메인테넌스: 3, 리조트트러스트: 3, 머니포워드: 2, 도쿄키라보시금융: 2, 미쓰이부동산물류리츠: 5, 미라이트원: 4,
  액티비아리츠: 4, 안도하자마: 2, 빅카메라: 1, 신포니아테크놀로지: 4, 마이크로닉스: 4, 마루이치강관: 4, 다이시호쿠에쓰금융: 3,
}
// 앞 그룹명에 걸려 이름 한가운데가 끊기는 짧은 이름은 아예 나누지 않는다(후지/쯔, 이비/덴, 마루/이, 마루/와). 들어가지 않으면 글자를 줄인다.
const JAPAN_NO_SPLIT = new Set(['후지쯔', '이비덴', '마루이', '마루와'])

function descriptorSplitPosition(chars: string[], words: readonly string[] = DESCRIPTOR_WORDS): number | null {
  const name = chars.join('')
  const word = words.find(candidate => name.endsWith(candidate))
  if (!word) return null
  const position = Array.from(name.slice(0, name.length - word.length)).length
  return position >= 1 ? position : null
}

// 그룹명 뒤에 의미 단어가 붙고 뒤에 이름이 더 이어지면 그 단어 뒤도 줄바꿈 후보로 둔다(삼성바이오/로직스).
function groupDescriptorSplitPositions(chars: string[], prefixes: readonly string[] = GROUP_PREFIXES, words: readonly string[] = DESCRIPTOR_WORDS): number[] {
  let lead = 0
  while (lead < chars.length && isAsciiChar(chars[lead])) lead += 1
  const rest = chars.slice(lead).join('')
  const positions: number[] = []
  for (const prefix of prefixes) {
    const prefixLength = Array.from(prefix).length
    if (!rest.startsWith(prefix)) continue
    const afterPrefix = rest.slice(prefix.length)
    for (const descriptor of words) {
      if (afterPrefix.startsWith(descriptor) && Array.from(afterPrefix).length > Array.from(descriptor).length) {
        positions.push(lead + prefixLength + Array.from(descriptor).length)
      }
    }
  }
  return positions
}

// 알파벳을 한글로 읽어 쓴 사명(비에이치=BH, 케이씨=KC, 엔씨=NC)의 글자 이름. 이름 앞쪽에 이런 글자가 2개 이상 이어지면 한 묶음으로 보고 묶음 가운데는 나누지 않는다.
const LETTER_NAMES = [
  '더블유', '에이치', '에이', '에프', '에스', '제이', '케이', '아이', '제트', '엑스', '와이', '브이', '아르',
  '엘', '엠', '엔', '앤', '비', '씨', '디', '이', '지', '피', '티', '유', '큐', '알', '오',
].sort((a, b) => b.length - a.length)

// 글자가 끝까지 한글 알파벳 이름으로만 읽히면 몇 개로 읽히는지, 아니면 null이다.
function letterCount(text: string): number | null {
  if (text === '') return 0
  for (const letter of LETTER_NAMES) {
    if (!text.startsWith(letter)) continue
    const rest = letterCount(text.slice(letter.length))
    if (rest !== null) return rest + 1
  }
  return null
}

// 한글 알파벳 이름처럼 읽히지만 그 안을 나누면 안 되는 흔한 단어(서린바/이오가 아니라 서린/바이오, 고스트스/튜디오가 아니라 고스트/스튜디오).
const LETTER_LOOKALIKE_WORDS = ['바이오', '스튜디오', '메디아이', '나비엔']

// 이름 끝이 한글 알파벳 이름 2개 이상으로 끝나고 그 앞이 있으면 그 묶음 앞을 돌려준다(강동/씨앤엘, 세미/티에스, 상신/이디피). 한글과 알파벳 사명의 경계라
// 영문·한글 경계처럼 두 줄의 글자 수 차이와 상관없이 쓴다. 이름 전체가 알파벳 이름이면(에스에이엠티) 경계가 없어서 쓰지 않고, 흔한 단어의 한가운데를 가르는 자리도 쓰지 않는다.
// 모음 하나짜리 알파벳(이·오·유) 뒤에 두 글자 알파벳(에스·에이·에프)이 이어지면 앞 글자와 한 음절로 읽혔을 가능성이 커서(크레오/에스지, 자이/에스앤디) 그 묶음은 뒤로 미룬다.
// 뒤에 한 글자 알파벳이 이어지면(삼영/이엔씨, 효성/오앤비) 알파벳으로 읽는다.
// 가장 긴 묶음을 잡되, 앞이 한 글자뿐이면 묶음이 3개 이상일 때만 쓴다(샘/씨엔에스는 나누고 인디/에프는 나누지 않는다).
const VOWEL_LETTER_NAMES = ['이', '오', '유']

function trailingLetterClusterPosition(chars: string[]): number | null {
  const name = chars.join('')
  if (letterCount(name) !== null) return null
  const candidates: Array<{ start: number; startsWithVowelLetter: boolean }> = []
  for (let start = 1; start < chars.length; start += 1) {
    const cluster = chars.slice(start).join('')
    const count = letterCount(cluster)
    if (count === null || count < 2 || (start < 2 && count < 3)) continue
    const splitsWord = LETTER_LOOKALIKE_WORDS.some(word => {
      for (let at = name.indexOf(word); at !== -1; at = name.indexOf(word, at + 1)) {
        if (at < start && start < at + word.length) return true
      }
      return false
    })
    if (splitsWord) continue
    const firstLetter = LETTER_NAMES.find(letter => cluster.startsWith(letter))
    const secondLetter = LETTER_NAMES.find(letter => cluster.startsWith(letter, firstLetter?.length ?? 0))
    const startsWithVowelLetter =
      firstLetter !== undefined && VOWEL_LETTER_NAMES.includes(firstLetter) && (secondLetter?.length ?? 0) > 1
    candidates.push({ start, startsWithVowelLetter })
  }
  return (candidates.find(candidate => !candidate.startsWithVowelLetter) ?? candidates[0])?.start ?? null
}

// 이름 맨 앞에서부터 한글 알파벳 이름이 이어지는 만큼 읽어, 각 글자가 끝나는 자리(글자 수)를 돌려준다. 글자가 2개 미만이면 null이다(이스케, 에이스침대 같은 일반 이름을 건드리지 않으려는 것).
function letterClusterBoundaries(chars: string[]): number[] | null {
  const name = chars.join('')
  const boundaries: number[] = []
  let at = 0
  while (at < name.length) {
    const letter = LETTER_NAMES.find(candidate => name.startsWith(candidate, at))
    if (!letter) break
    at += letter.length
    boundaries.push(Array.from(name.slice(0, at)).length)
  }
  return boundaries.length >= 2 ? boundaries : null
}

// 이름 뒤에 붙는 우선주 표시·지주사 접미어 앞에서 줄을 나눈다(현대차/2우B, 삼성물산/우B, 신한/지주, 한화/홀딩스, 한국금융/지주우). 앞부분이 2글자 이상일 때만 접미어로 본다.
// 맨 끝이 그냥 '우'인 이름(삼성전자우, 계양전기우)은 앞부분이 3글자 이상일 때만 떼고, '로우'로 끝나는 이름(에코글로우, 이오플로우)은 우선주가 아니라서 떼지 않는다.
const PLAIN_PREFERRED_MIN_BASE_LENGTH = 3

function suffixSplitPosition(chars: string[]): number | null {
  const name = chars.join('')
  const match = name.match(/((?:홀딩스|홀딩|지주회사|지주)우?|\d우[A-C]?|우[A-C]?)$/)
  if (!match) return null
  const isPlainPreferred = match[0] === '우'
  if (isPlainPreferred && name.endsWith('로우')) return null
  const position = Array.from(name.slice(0, name.length - match[0].length)).length
  return position >= (isPlainPreferred ? PLAIN_PREFERRED_MIN_BASE_LENGTH : 2) ? position : null
}

// 공백이나 그룹명 뒤에서 나눴을 때 두 줄의 글자 수 차이가 이만큼 이하면 그 자리를 쓴다. 차이가 더 크면 균형 있게 나눈다(롯데에너지/머티리얼즈).
// 우선주·지주사 접미어(삼성전자/우, 신한/지주)는 글자 수 차이와 상관없이 접미어 앞에서 나눈다.
const MAX_WORD_SPLIT_DIFF = 3

// 두 줄로 나눌 자리 후보. 영문·숫자·기호 한 덩어리(E1, OCI, F&F) 안에서는 나누지 않는다.
// atSpaces: 공백. atMeaning: 영문·한글 경계(영어/한글, 한글/영어: LG/이노텍, BNK/금융)와 그룹명 뒤(한화/비전). 공백과 그룹명 뒤는 두 줄의 글자 수 차이가 MAX_WORD_SPLIT_DIFF 이하인 자리만 두고, 영문·한글 경계는 차이와 상관없이 둔다.
// atSuffix: 우선주·지주사 접미어 앞. all: 아무 자리.
function splitCandidates(chars: string[], market: LabelMarket = 'korea') {
  // 그룹 이름은 낱말 가운데를 끊지 않고 공백과 가운뎃점 뒤에서만 나눈다(광통/신이 아니라 글자를 줄인다).
  if (market === 'group') {
    const positions = Array.from({ length: Math.max(0, chars.length - 1) }, (_, k) => k + 1).filter(i => chars[i] === ' ' || chars[i - 1] === ' ' || chars[i - 1] === '·')
    return { all: positions, atSpaces: positions, atMeaning: [], atSuffix: [] }
  }
  if (market === 'japan') {
    const fullName = chars.join('')
    if (JAPAN_NO_SPLIT.has(fullName)) return { all: [], atSpaces: [], atMeaning: [], atSuffix: [] }
    const fixed = JAPAN_FIXED_SPLITS[fullName]
    if (fixed !== undefined) return { all: Array.from({ length: chars.length - 1 }, (_, k) => k + 1), atSpaces: [], atMeaning: [fixed], atSuffix: [] }
  }
  // 미국·대만 종목명은 한글 이름에 띄어쓰기가 없어서 뜻이 갈리는 자리를 usaLabelBreaks·taiwanLabelBreaks의 목록으로 정한다. 한국·일본 그룹명·업종 단어 목록은 쓰지 않는다.
  if (market === 'usa' || market === 'taiwan') {
    const fixed = (market === 'usa' ? USA_LABEL_SPLITS : TAIWAN_LABEL_SPLITS)[chars.join('')]
    if (fixed !== undefined && fixed < chars.length) return { all: Array.from({ length: chars.length - 1 }, (_, k) => k + 1), atSpaces: [], atMeaning: [fixed], atSuffix: [] }
  }
  const prefixes = market === 'japan' ? JAPAN_GROUP_PREFIXES : market === 'usa' || market === 'taiwan' ? [] : GROUP_PREFIXES
  const words = market === 'japan' ? JAPAN_DESCRIPTOR_WORDS : market === 'usa' || market === 'taiwan' ? [] : DESCRIPTOR_WORDS
  const cluster = letterClusterBoundaries(chars)
  const clusterEnd = cluster ? cluster[cluster.length - 1] : 0
  // 영문·숫자·기호 덩어리 안과 한글 알파벳 이름 한 글자(에이치, 케이 등) 안에서는 나누지 않는다.
  const all = Array.from({ length: Math.max(0, chars.length - 1) }, (_, k) => k + 1)
    .filter(i => !(isAsciiChar(chars[i - 1]) && isAsciiChar(chars[i])))
    .filter(i => !(cluster && i < clusterEnd && !cluster.includes(i)))
  const lengthDiff = (i: number) => Math.abs(
    Array.from(chars.slice(0, i).join('').trim()).length - Array.from(chars.slice(i).join('').trim()).length,
  )
  const closeEnough = (positions: number[]) => positions.filter(i => lengthDiff(i) <= MAX_WORD_SPLIT_DIFF)
  const atSpaces = closeEnough(all.filter(i => chars[i] === ' ' || chars[i - 1] === ' '))
  const atScriptEdge = all.filter(i => chars[i] !== ' ' && chars[i - 1] !== ' ' && isAsciiChar(chars[i - 1]) !== isAsciiChar(chars[i]))
  // 한글 알파벳 묶음 끝(케이씨/텍, 엔씨/소프트)과 끝 단어 앞(넥슨/게임즈)도 그룹명 뒤처럼 글자 수 차이가 3 이하일 때 쓴다.
  const clusterSplit = cluster && clusterEnd < chars.length ? [clusterEnd] : []
  const descriptorAt = descriptorSplitPosition(chars, words)
  const groupAt = closeEnough(groupSplitPositions(chars, prefixes).filter(i => all.includes(i)))
  const trailingCluster = trailingLetterClusterPosition(chars)
  const atMeaning = Array.from(new Set([...atScriptEdge, ...(trailingCluster === null || !all.includes(trailingCluster) ? [] : [trailingCluster]), ...closeEnough([...groupSplitPositions(chars, prefixes), ...groupDescriptorSplitPositions(chars, prefixes, words), ...clusterSplit].filter(i => all.includes(i))), ...(groupAt.length > 0 || descriptorAt === null || !all.includes(descriptorAt) ? [] : closeEnough([descriptorAt]))])).sort((a, b) => a - b)
  const suffixAt = suffixSplitPosition(chars)
  const atSuffix = suffixAt !== null && all.includes(suffixAt) ? [suffixAt] : []
  return { all, atSpaces, atMeaning, atSuffix }
}

// 두 줄로 나눌 자리를 고른다. 순서는 (1) 공백 (2) 접미어(우·지주·홀딩스) (3) 영문·한글 경계와 그룹명 뒤 (4) 긴 줄이 가장 짧아지는 아무 자리.
// 폭이 같으면 윗줄이 더 긴 쪽을 고른다(테크/윙). 앞 단계 자리가 폭에 안 들어가면 다음 단계로 넘어간다.
function splitTwoLines(name: string, size: number, avail: number, mode: 'suffix' | 'semantic' | 'any', market: LabelMarket): [string, string] | null {
  const chars = Array.from(name)
  const bestSplit = (positions: number[]): { lines: [string, string]; max: number } | null => {
    let best: { lines: [string, string]; max: number } | null = null
    for (const i of positions) {
      const left = chars.slice(0, i).join('').trim()
      const right = chars.slice(i).join('').trim()
      if (!left || !right) continue
      const max = Math.max(textWidth(left, size), textWidth(right, size))
      if (!best || max <= best.max) best = { lines: [left, right], max }
    }
    return best
  }
  const { all, atSpaces, atMeaning, atSuffix } = splitCandidates(chars, market)
  const stages = mode === 'suffix' ? [atSpaces, atSuffix] : mode === 'semantic' ? [atSpaces, atSuffix, atMeaning] : [atSpaces, atSuffix, atMeaning, all]
  for (const positions of stages) {
    const found = bestSplit(positions)
    if (found && found.max <= avail) return found.lines
  }
  return null
}

export interface StockLabelFit {
  nameLines: string[] | null
  nameSize: number
  rateSize: number | null
}

type FitInput = Parameters<typeof fitStockLabelAt>[0]

export function fitStockLabel(input: FitInput): StockLabelFit {
  return fitStockLabelAt(input)
}

// 지도 자체 확대(HeatmapZoom)용 두 가지 맞춤 — 둘 다 확대 배율과 상관없이 박스 크기만으로 정해진다(2026-12-06 사용자 결정: finviz처럼 글자 크기 고정).
//   base: 1배 규칙(MIN_FONT 이상) 그대로. 1배에서 보이던 글자는 확대해도 이 결과를 쓴다.
//   revealed: 최대 배율에서 MIN_FONT가 되는 크기까지 내려 맞춘 결과. 1배에서 숨었던 이름, 이름만 보이던 박스의 등락률을 이걸로 보여 준다.
// 배율마다 다시 맞추면 줄 나눌 자리의 우선순위·등락률 크기가 배율 따라 달라져 이미 보이던 글자가 계속 바뀌었다.
export function fitStockLabelForZoom(input: FitInput, maxZoom: number): { base: StockLabelFit; revealed: StockLabelFit } {
  const base = fitStockLabelAt({ ...input, minFont: MIN_FONT })
  const complete = (base.nameLines !== null || base.rateSize !== null) && (base.rateSize !== null || !input.wantRate || !input.wantName)
  // 확대 중에는 이름 양옆 여백이 화면 4px로 유지된다(StockBox). 숨은 이름은 화면에서 MIN_FONT가 되는 배율(MIN_FONT/size)부터 보이므로,
  // 그때의 여백(NAME_SIDE / 배율 = NAME_SIDE * size / MIN_FONT, 1배 박스 기준)만 빼고 맞춘다. 배율이 더 커지면 여백은 더 줄어 늘 들어간다.
  // 1배 여백(10px)을 그대로 빼면 작은 박스는 글자 자리가 거의 없어 이름이 박스에 비해 아주 작게 나왔다(2026-12-06 사용자 제보).
  return { base, revealed: complete ? base : fitStockLabelAt({ ...input, minFont: MIN_FONT / maxZoom, nameSide: size => NAME_SIDE * size / MIN_FONT }) }
}

// 배율에 맞춰 둘 중 하나를 고른다. 화면에서 MIN_FONT 이상으로 보이는 글자만 내보인다. 고른 결과의 글자 크기는 바꾸지 않는다.
export function pickZoomedLabel({ base, revealed }: { base: StockLabelFit; revealed: StockLabelFit }, zoom: number): StockLabelFit {
  if (revealed === base || zoom <= 1) return base
  const visible = (size: number | null) => size !== null && size * zoom >= MIN_FONT - 0.01
  if (base.nameLines !== null) {
    // 이름만 보이던 박스 — 등락률까지 화면에서 읽을 만해지면 그때 한 번 바꾼다(finviz와 같음).
    return revealed.nameLines !== null && visible(revealed.nameSize) && visible(revealed.rateSize) ? revealed : base
  }
  if (base.rateSize !== null) return base
  if (revealed.nameLines !== null) {
    if (!visible(revealed.nameSize)) return base
    return visible(revealed.rateSize) ? revealed : { ...revealed, rateSize: null }
  }
  return visible(revealed.rateSize) ? revealed : base
}

function fitStockLabelAt({
  name,
  rateText,
  width,
  height,
  baseFont,
  wantName,
  wantRate,
  market = 'korea',
  minFont = MIN_FONT,
  nameSide = () => NAME_SIDE,
}: {
  name: string
  rateText: string
  width: number
  height: number
  baseFont: number
  wantName: boolean
  wantRate: boolean
  // 일본 종목은 일본 사명 전용, 미국·대만 종목은 그 나라 이름 목록(usaLabelBreaks·taiwanLabelBreaks)으로 줄을 나눈다(기본은 한국).
  market?: LabelMarket
  // 가장 작은 글자 크기. 지도 자체 확대(HeatmapZoom) 중에는 MIN_FONT/배율을 넘겨, 화면에서 MIN_FONT 이상으로 보일 때 숨은 이름이 나타나게 한다.
  // 크기는 박스에서만 정해지고(큰 쪽부터 0.5px씩 내려가며 처음 들어가는 크기) 이 값은 보일지 말지만 가른다.
  minFont?: number
  // 글자 크기별 이름 양옆 여백 합(1배 박스 기준). 기본은 NAME_SIDE, 확대해서 나타나는 이름은 fitStockLabelForZoom이 넘긴다.
  nameSide?: (size: number) => number
}): StockLabelFit {
  const innerHeight = height - 2
  const nameAvail = (size: number) => width - nameSide(size)
  const rateAvail = width - RATE_SIDE
  // 등락률 글자 크기: 이름 크기에 비례하되 MIN_FONT 아래로는 안 내리고, 폭에 안 들어가면 MIN_FONT까지 줄인다. 그래도 안 들어가면 null.
  const rateSizeFor = (nameSize: number): number | null => {
    // 바라는 크기의 바닥은 확대와 상관없이 MIN_FONT로 고정한다 — minFont를 쓰면 확대할 때마다 등락률이 줄고 이름이 커져 이미 보이던 글자가 바뀐다.
    // 확대해서야 보이는 이름(MIN_FONT보다 작은 이름)은 이름 크기에 비례한다.
    const wanted = nameSize >= MIN_FONT ? Math.max(MIN_FONT, nameSize * RATE_FONT_SCALE) : nameSize * RATE_FONT_SCALE
    // 등락률은 숫자 폭이 같은(tabular) 글꼴이라 가장 넓은 숫자 0으로 재야 실제 폭에 맞는다(그냥 재면 최대 20%까지 좁게 나온다).
    const fitting = rateAvail * 100 / width100(rateText.replace(/[0-9]/g, '0'))
    const size = Math.min(wanted, fitting)
    return size >= minFont ? size : null
  }
  const none: StockLabelFit = { nameLines: null, nameSize: baseFont, rateSize: null }
  if (wantName) {
    // 접미어(우선주 우·지주·홀딩스)가 있으면 그 앞에서, 뜻이 갈리는 자리(공백, 영문·한글 경계, 그룹명 뒤)가 있으면 그 자리에서 글자를 줄여서라도 나눈다. 그래도 안 되면 아무 자리에서나 나눈다.
    const { atSpaces, atMeaning, atSuffix } = splitCandidates(Array.from(name), market)
    const passes: Array<'suffix' | 'semantic' | 'any'> = atSuffix.length > 0 ? ['suffix', 'semantic', 'any'] : atSpaces.length + atMeaning.length > 0 ? ['semantic', 'any'] : ['any']
    const searchName = (withRate: boolean): StockLabelFit | null => {
      const heightOf = (size: number, lines: number) => {
        const rate = withRate ? rateSizeFor(size) : null
        return { rate, fits: LABEL_LINE_HEIGHT * size * lines + (rate ? rate * LABEL_LINE_HEIGHT : 0) <= innerHeight }
      }
      // 한 줄로 들어가는 가장 큰 글자 크기.
      let one: StockLabelFit | null = null
      for (let size = baseFont; size >= minFont; size -= 0.5) {
        const { rate, fits } = heightOf(size, 1)
        if (fits && textWidth(name, size) <= nameAvail(size)) { one = { nameLines: [name], nameSize: size, rateSize: rate }; break }
      }
      // 두 줄로 들어가는 가장 큰 글자 크기 — 나눌 자리 우선순위(passes)대로 처음 되는 쪽을 쓴다.
      let two: StockLabelFit | null = null
      for (const mode of passes) {
        for (let size = baseFont; size >= minFont && !two; size -= 0.5) {
          const { rate, fits } = heightOf(size, 2)
          if (!fits) continue
          const lines = splitTwoLines(name, size, nameAvail(size), mode, market)
          if (lines) two = { nameLines: lines, nameSize: size, rateSize: rate }
        }
        if (two) break
      }
      // 한 줄보다 두 줄이 글자를 더 크게 쓸 수 있으면 두 줄, 아니면 한 줄이다.
      // 대만의 한 단어 이름(노바텍)은 한 줄로 들어가면 글자가 작아도 나누지 않는다.
      if (one && market === 'taiwan' && passes[0] === 'any') return one
      if (one && two) return two.nameSize > one.nameSize ? two : one
      return one ?? two
    }
    // 종목명과 등락률 중 하나만 들어가면 종목명이 먼저다 — 둘이 함께 안 들어가면 등락률을 빼고 이름만 보여 준다.
    const found = (wantRate ? searchName(true) : null) ?? searchName(false)
    if (found) return found
  }
  // 설정에서 등락률만 고른 경우에만 등락률만 보여 준다. 이름을 보여 주려 했는데 안 들어간 경우에는 등락률만 남기지 않고 아무것도 그리지 않는다.
  if (!wantRate || wantName) return none
  const rate = rateSizeFor(baseFont)
  if (rate && rate * LABEL_LINE_HEIGHT <= innerHeight) return { nameLines: null, nameSize: baseFont, rateSize: rate }
  return none
}
