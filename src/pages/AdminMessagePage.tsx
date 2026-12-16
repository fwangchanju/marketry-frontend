import { useLocalPersistedState } from '@/hooks/useLocalPersistedState'
import { useEffect, useRef, useState } from 'react'
import { adminMenu } from '@/utils/marketMenu'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import sampleMapImage from '@/assets/telegram-map-sample.png'
import sampleJapanMapImage from '@/assets/telegram-japan-map-sample.png'
import sampleTaiwanMapImage from '@/assets/telegram-taiwan-map-sample.png'
import sampleUsaMapImage from '@/assets/telegram-usa-map-sample.png'
import {
  getTelegramSendSetting,
  sortCountries,
  saveTelegramSendSetting,
  sendTelegramReportOnce,
  sendJapanTelegramReportOnce,
  sendTaiwanTelegramReportOnce,
  sendUsaTelegramReportOnce,
  type SendCountry,
  type TelegramSendSetting,
  type TelegramSendSettingInput,
} from '@/api/adminTelegram'
import DigitalClockPicker from '@/components/DigitalClockPicker'
import IntervalDial from '@/components/IntervalDial'
import NavBar from '@/components/NavBar'
import NavBarPageActions from '@/components/NavBarPageActions'
import NavSubBar from '@/components/NavSubBar'
import ScreenshotModal from '@/components/ScreenshotModal'
import SettingsPanel, { SettingsPanelGroup, ToggleSwitch } from '@/components/SettingsPanel'
import { InfoPageHeading, InfoSection } from '@/components/InfoDocument'
import PageMainFrame from '@/components/PageMainFrame'
import Toolbar from '@/components/Toolbar'
import ToolbarModeText from '@/components/ToolbarModeText'
import DisclaimerFooter from '@/components/DisclaimerFooter'
import MainAreaLoading from '@/components/MainAreaLoading'
import Spinner from '@/components/Spinner'
import { useNativeFullscreen } from '@/hooks/useNativeFullscreen'
import { useSession } from '@/hooks/useSession'
import { useSettingsPanelSide } from '@/hooks/useSettingsPanelSide'
import { HistoryIcon, SaveIcon } from '@/components/icons/AppIcons'
import { appAlert, appConfirm, appWarnConfirm } from '@/utils/appDialogBus'
import { copyDataUrlToClipboard, screenshotElementToClipboard } from '@/utils/screenshotToClipboard'
import { isAdminSession } from '@/utils/adminAccess'

const SAMPLE_TIME = '15:40'
// 발송 테스트 버튼과 미리보기는 왼쪽 메뉴의 나라 순서(한국 → 일본 → 대만 → 미국)로 두 개씩 두 줄이다(2026-12-16 사용자 결정).
// 미리보기 네 장은 모두 2026-12-14 종가 지도다. 날짜가 어긋나지 않게 바꿀 때는 네 장을 함께 바꾸고 글도 그림의 값에 맞춘다.
// errorMessages는 서버가 돌려주는 errorCode별 안내다.
const SEND_MARKETS = [{
  key: 'korea',
  country: 'KR',
  label: '한국',
  name: '국내',
  image: sampleMapImage,
  caption: '#코스피 #코스닥 #마감\n헬스케어 +5.4%\n배터리 +5.1%',
  send: sendTelegramReportOnce,
  errorMessages: {
    KOREA_NO_COMMON_SNAPSHOT: '발송할 국내 공통 스냅샷이 없어 보내지 않았습니다.',
    KOREA_MAP_CAPTURE_FAILED: '국내 지도 캡처에 실패했습니다.',
    KOREA_TELEGRAM_SEND_FAILED: '텔레그램 전송에 실패했습니다.',
  },
}, {
  key: 'japan',
  country: 'JP',
  label: '일본',
  name: '일본',
  image: sampleJapanMapImage,
  caption: '#닛케이 #마감 (20분 지연)\n전자 부품 +3.4%\nAI 인프라 +2.6%',
  send: sendJapanTelegramReportOnce,
  errorMessages: overseasErrorMessages('JAPAN', '일본'),
}, {
  key: 'taiwan',
  country: 'TW',
  label: '대만',
  name: '대만',
  image: sampleTaiwanMapImage,
  caption: '#대만가권 #마감\n소프트웨어 +7.4%\n운송 +1.9%',
  send: sendTaiwanTelegramReportOnce,
  errorMessages: overseasErrorMessages('TAIWAN', '대만'),
}, {
  key: 'usa',
  country: 'US',
  label: '미국',
  name: '미국',
  image: sampleUsaMapImage,
  caption: '#SP500 #마감\n유틸리티 +0.4%\nAI 인프라 +0.2%',
  send: sendUsaTelegramReportOnce,
  errorMessages: overseasErrorMessages('USA', '미국'),
}] as const
type SendMarket = (typeof SEND_MARKETS)[number]
const SAMPLE_HASHTAG_PATTERN = /(#코스피|#코스닥|#닛케이|#대만가권|#SP500|#마감)/g

function overseasErrorMessages(code: string, name: string): Record<string, string> {
  return {
    [`NO_${code}_QUOTES`]: `발송할 ${name} 시세가 없습니다.`,
    [`${code}_QUOTE_LOOKUP_FAILED`]: `${name} 시세 조회에 실패했습니다.`,
    [`${code}_MAP_CAPTURE_FAILED`]: `${name} 지도 캡처에 실패했습니다.`,
    [`${code}_TELEGRAM_SEND_FAILED`]: '텔레그램 전송에 실패했습니다.',
  }
}

function renderSampleCaption(caption: string) {
  const lines = caption.split('\n')
  return lines.map((line, lineIndex) => (
    <span key={lineIndex}>
      {line.split(SAMPLE_HASHTAG_PATTERN).map((part, partIndex) => (
        /^#(?:코스피|코스닥|닛케이|대만가권|SP500|마감)$/.test(part)
          ? <span key={partIndex} className="text-[var(--sub-yellow)]">{part}</span>
          : part
      ))}
      {lineIndex < lines.length - 1 && '\n'}
    </span>
  ))
}

function toDraft(setting: TelegramSendSetting): TelegramSendSettingInput {
  return {
    enabled: setting.enabled,
    countries: setting.countries,
    sectorSendMinute: setting.sectorSendMinute,
    sectorSendIntervalMinutes: setting.sectorSendIntervalMinutes,
  }
}

// 서버가 저장할 때 하는 검사와 같은 기준 — 어긋난 값은 저장 버튼을 막아 서버 오류를 피한다.
function isValidDraft(draft: TelegramSendSettingInput, setting: TelegramSendSetting) {
  const { collectIntervalMinutes } = setting
  if (draft.sectorSendMinute <= 0 || draft.sectorSendMinute % collectIntervalMinutes !== 0) return false
  if (draft.sectorSendIntervalMinutes <= 0 || draft.sectorSendIntervalMinutes % collectIntervalMinutes !== 0) return false
  return true
}

function isSameDraft(a: TelegramSendSettingInput, b: TelegramSendSettingInput) {
  return (
    a.enabled === b.enabled &&
    a.countries.join() === b.countries.join() &&
    a.sectorSendMinute === b.sectorSendMinute &&
    a.sectorSendIntervalMinutes === b.sectorSendIntervalMinutes
  )
}

// 나라마다 번호 칸을 두고 한 화면에 한 나라만 보이게 세로로 놓는다(2026-12-16 사용자 결정).
// 163px은 본문 밖의 고정 영역(상단 줄·툴바·하단 정보줄), 77px은 칸 안의 나머지(이동 여백 16 + 제목 줄 40 + 아래 여백 20 + 구분선 1)다.
// 1.9는 카드 높이÷너비(이미지 비율 1295/810 + 글자 줄)다.
const SAMPLE_SLOT_HEIGHT = 'calc(100dvh - 163px - 77px)'
const SAMPLE_CARD_MAX_WIDTH = `min(32rem, calc(${SAMPLE_SLOT_HEIGHT} / 1.9))`
// 카드 안 글자도 카드 너비에 맞춰 함께 줄인다. 최대 18px은 기존 text-lg와 같다.
const SAMPLE_TEXT = 'text-[clamp(8px,4.35cqw,18px)]'

// 관리자 전용 메시지 페이지 — 텔레그램으로 나가는 정기 발송(서머리 화면 이미지)을 운영자가 켜고 끄고 시각을 바꾼다.
// 저장된 값이 없으면 꺼짐이고 시각은 서버 기본값이다. 수집 실패 알림(개발자 채널)은 이 스위치와 별개로 간다.
// 화면에서 숨기는 것과 별개로 서버도 /api/admin/** 을 ADMIN만 허용한다. 관리자가 아니면 안내 문구만 보여 준다.
export default function AdminMessagePage() {
  const { data: session, isLoading } = useSession()
  const isAdmin = isAdminSession(session)
  const { isNativeFullscreen, handleToggleNativeFullscreen } = useNativeFullscreen()
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useLocalPersistedState('settingsPanel.open', true)
  const { isOnLeft: isSettingsOnLeft, toggleSide: toggleSettingsSide } = useSettingsPanelSide()
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copying' | 'copied' | 'error'>('idle')
  const [draft, setDraft] = useState<TelegramSendSettingInput | null>(null)
  const screenshotRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()

  const setting = useQuery({
    queryKey: ['admin-telegram-setting', session?.userId],
    queryFn: ({ signal }) => getTelegramSendSetting(signal),
    enabled: isAdmin,
    staleTime: 0,
    retry: false,
  })
  useEffect(() => {
    if (setting.data) setDraft(toDraft(setting.data))
  }, [setting.data])

  const save = useMutation({
    mutationFn: saveTelegramSendSetting,
    onSuccess: saved => {
      queryClient.setQueryData(['admin-telegram-setting', session?.userId], saved)
    },
    onError: () => {
      void appAlert('저장하지 못했습니다. 입력값을 확인하고 다시 시도해 주세요.', { title: '저장 실패' })
    },
  })

  // 발송 테스트는 한 번에 한 나라만 보낸다.
  const sendOnce = useMutation({
    mutationFn: (market: SendMarket) => market.send(),
    meta: { skipGlobalError: true },
    onSuccess: (_, { key, name }) => {
      void appAlert(`${key === 'korea' ? '국내증시' : name} 지도를 텔레그램에 보냈습니다.`, { title: `${name} 발송 완료` })
    },
    onError: (error, { name, errorMessages }) => {
      const response = isAxiosError(error) ? error.response : undefined
      const body = response?.data as
        | { errorCode?: string; properties?: { errorCode?: string } }
        | string
        | undefined
      const errorCode = typeof body === 'object' && body !== null ? body.errorCode ?? body.properties?.errorCode : undefined
      const message =
        (errorMessages as Record<string, string>)[errorCode ?? ''] ??
        (response
          ? `${name} 지도 발송에 실패했습니다. (HTTP ${response.status}) 다시 시도해 주세요.`
          : '서버 응답을 확인하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.')
      void appAlert(message, { title: `${name} 발송 실패` })
    },
  })
  const sendingKey = sendOnce.isPending ? sendOnce.variables.key : null

  const handleCopy = async (previewSrc?: string | null) => {
    if (!previewSrc && !screenshotRef.current) return
    setCopyStatus('copying')
    try {
      if (previewSrc) await copyDataUrlToClipboard(previewSrc)
      else if (screenshotRef.current) await screenshotElementToClipboard(screenshotRef.current)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    } finally {
      setTimeout(() => setCopyStatus('idle'), 2000)
    }
  }
  const copyLabel = copyStatus === 'copying' ? 'Copying' : copyStatus === 'copied' ? 'Copied' : copyStatus === 'error' ? 'Failed' : 'Copy'

  const saved = setting.data
  const isDirty = saved !== undefined && draft !== null && (isSameDraft(draft, toDraft(saved)) === false || saved.saved === false)

  // 설정창 헤더 오른쪽의 되돌리기·저장 — 다른 페이지 설정창과 같은 아이콘이다. 바꾼 값이 있으면 저장 아이콘 모서리에 점이 뜬다.
  const handleDiscard = async () => {
    if (saved === undefined || isDirty === false) return
    if (await appConfirm('기존 저장값으로 되돌리시겠습니까?', { title: '되돌리기' })) setDraft(toDraft(saved))
  }
  const handleSave = async () => {
    if (saved === undefined || draft === null || isDirty === false || save.isPending) return
    if (isValidDraft(draft, saved) === false) {
      void appAlert('입력값이 올바르지 않습니다.\n시각과 간격을 확인해 주세요.', { title: '저장하기' })
      return
    }
    if (await appConfirm('지금 변경사항을 저장하시겠습니까?', { title: '저장하기' })) save.mutate(draft)
  }
  const handleSendOnce = async (market: SendMarket) => {
    if (sendOnce.isPending) return
    // 보내는 동안 이미지 위 로딩이 보이도록 그 나라 카드로 먼저 이동한다.
    document.getElementById(`message-sample-${market.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (await appWarnConfirm(`가장 최근 ${market.name}증시 지도를 1회 전송합니다.`, {
      title: `${market.name} 발송 테스트 1회`,
      mutedMessage: '정기발송은 그대로 진행됩니다.',
    })) {
      sendOnce.mutate(market)
    }
  }
  const headerActions = (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="초기화" data-hint="저장값으로 되돌리기" disabled={save.isPending} onClick={() => void handleDiscard()} className="group relative flex h-6 w-6 items-center justify-center border-0 bg-transparent p-0 text-ui-muted outline-none transition-colors hover:text-brand focus-visible:text-brand disabled:opacity-50">
        <HistoryIcon className="h-5 w-5" aria-hidden="true" />
      </button>
      <button type="button" aria-label="저장" data-hint="변경값으로 저장하기" disabled={save.isPending} onClick={() => void handleSave()} className="group relative flex h-6 w-6 items-center justify-center border-0 bg-transparent p-0 text-ui-muted outline-none transition-colors hover:text-brand focus-visible:text-brand disabled:opacity-50">
        {isDirty && <span aria-hidden="true" className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-brand" />}
        <SaveIcon className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  )

  const updateDraft = (patch: Partial<TelegramSendSettingInput>) => setDraft(previous => (previous ? { ...previous, ...patch } : previous))

  const toggleCountry = (country: SendCountry) => setDraft(previous => (previous
    ? { ...previous, countries: sortCountries(previous.countries.includes(country) ? previous.countries.filter(value => value !== country) : [...previous.countries, country]) }
    : previous))

  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-ui-background">
      <NavBar />
      <NavSubBar
        actions={
          <NavBarPageActions
            isNativeFullscreen={isNativeFullscreen}
            onToggleFullscreen={handleToggleNativeFullscreen}
            onToggleSettings={() => setIsSettingsOpen(previous => !previous)}
            isSettingsOpen={isSettingsOpen}
            onOpenShare={() => setIsShareOpen(true)}
            isScreenshotOpen={isShareOpen}
          />
        }
      />
      <div className="flex min-h-0 flex-1">
        <div className="main-settings-row relative z-10 flex min-h-0 min-w-0 flex-1 overflow-hidden bg-ui-background text-ui-white">
          <div ref={screenshotRef} data-main-area className="relative mt-[4px] flex min-h-0 min-w-0 flex-1 flex-col bg-ui-background text-ui-white">
            {isLoading ? (
              <p role="status" className="m-auto text-base text-ui-text">관리자 권한을 확인하는 중입니다.</p>
            ) : !isAdmin ? (
              <p className="m-auto text-center text-base text-ui-text">관리자 전용 페이지입니다.</p>
            ) : (
              <>
                <Toolbar>
                  <ToolbarModeText page="ADMIN" label="MESSAGE" showChevron menu={adminMenu('MESSAGE')} />
                </Toolbar>
                <PageMainFrame borderless
                  className="p-0"
                  heading={saved ? (
                    <div className="mx-auto w-full max-w-4xl">
                      <InfoPageHeading
                        flushBottom
                        title="메시지"
                        summary="증시 지도를 텔레그램으로 받아봅니다."
                      />
                    </div>
                  ) : undefined}
                >
                  <article aria-label="메시지" className="mx-auto min-h-full w-full max-w-4xl space-y-5">
                    {setting.isError ? (
                      <MainAreaLoading><Spinner errorMessage="데이터를 불러오지 못했습니다." onRetry={() => void setting.refetch()} /></MainAreaLoading>
                    ) : saved ? SEND_MARKETS.map((sample, index) => (
                      <InfoSection key={sample.key} id={`message-sample-${sample.key}`} number={String(index + 1)} title={sample.label}>
                        <div className="flex items-center justify-center" style={{ minHeight: SAMPLE_SLOT_HEIGHT }}>
                          <div className="w-full rounded-2xl rounded-bl-md bg-ui-control p-1 [container-type:inline-size]" style={{ maxWidth: SAMPLE_CARD_MAX_WIDTH }}>
                            <p className={`m-0 px-3 pb-1 pt-1.5 ${SAMPLE_TEXT} font-medium text-[var(--sub-yellow)]`}>MARKETRY</p>
                            <div className="relative overflow-hidden">
                              <img src={sample.image} alt={`텔레그램 ${sample.name}증시 지도 발송 예시`} className="block h-auto w-full" draggable={false} />
                              {sendingKey === sample.key && (
                                <div className="absolute inset-0 flex items-center justify-center bg-ui-background/60">
                                  <Spinner className="h-16 w-16" />
                                </div>
                              )}
                            </div>
                            <div className="flex flex-wrap items-end justify-between gap-2 px-3 pb-1.5 pt-2">
                              <p className={`m-0 whitespace-pre-line ${SAMPLE_TEXT} leading-snug text-ui-white`}>{renderSampleCaption(sample.caption)}</p>
                              <span className={`flex shrink-0 items-center gap-1.5 ${SAMPLE_TEXT} text-ui-text`}>
                                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1em] fill-none stroke-current" strokeWidth="2"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12Z" /><circle cx="12" cy="12" r="3" /></svg>
                                2
                                <span className="ml-1.5">{SAMPLE_TIME}</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      </InfoSection>
                    )) : (
                      <MainAreaLoading><Spinner /></MainAreaLoading>
                    )}
                  </article>
                </PageMainFrame>
              </>
            )}
            <DisclaimerFooter />
          </div>
          {isAdmin && (
            <div className={`flex shrink-0 pt-[4px] ${isSettingsOnLeft ? 'order-first' : ''}`}>
              <SettingsPanel
                pageLabel="Message"
                showPreferenceActions={false}
                isOpen={isSettingsOpen}
                onOpenChange={setIsSettingsOpen}
                isOnLeft={isSettingsOnLeft}
                onToggleSide={toggleSettingsSide}
                sectionOrder={['adminManage']}
                sectionIconOverrides={{ adminManage: 'mail' }}
                sectionLabelOverrides={{ adminManage: '메시지' }}
                headerRight={headerActions}
              >
                <SettingsPanelGroup section="adminManage">
                  <div className="settings-plain-content">
                    {saved && draft && (
                      <>
                        <div className="settings-ops-item h-[180px] text-sm">
                          <div className="settings-custom-control">
                            <h2 className="settings-plain-title m-0 text-[15px] font-medium leading-[22px] text-ui-white">발송 테스트</h2>
                            <p className="settings-description m-0 mt-1 max-w-full text-xs font-medium text-ui-muted">한국·일본·대만·미국 지도를 따로 전송</p>
                            <div className="mt-auto mb-auto grid max-w-full grid-cols-2 gap-[6px] settings-control-inset">
                              {SEND_MARKETS.map(market => (
                                <button
                                  key={market.key}
                                  type="button"
                                  disabled={sendOnce.isPending}
                                  aria-busy={sendingKey === market.key}
                                  onClick={() => void handleSendOnce(market)}
                                  className="flex h-[25px] items-center justify-center settings-chip-hover rounded-[4px] border-0 bg-brand-surface text-[13px] leading-[1.3] font-medium text-ui-white focus-visible:bg-brand-surface-hover disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  {sendingKey === market.key ? <Spinner className="h-4 w-4" /> : market.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="settings-ops-item h-[180px] text-sm">
                          <div className="settings-custom-control">
                            {/* 제목 오른쪽 스위치가 전체를 켜고 끄고, 아래 배지로 나라를 고른다. 전체를 꺼도 고른 나라는 남는다(2026-12-16 사용자 결정). */}
                            <div className="flex max-w-full items-center justify-between">
                              <h2 className={`settings-plain-title m-0 text-[15px] font-medium leading-[22px] ${draft.enabled ? 'text-ui-white' : 'text-ui-muted'}`}>정기발송</h2>
                              <ToggleSwitch checked={draft.enabled} onChange={() => updateDraft({ enabled: !draft.enabled })} label="정기발송" hideLabel />
                            </div>
                            <p className={`settings-description m-0 mt-1 max-w-full text-xs font-medium text-ui-muted ${draft.enabled ? '' : 'opacity-35'}`}>정기 리포트를 보낼 국가</p>
                            <div role="group" aria-label="정기발송 국가" className="mt-auto mb-auto grid max-w-full grid-cols-2 gap-[6px] settings-control-inset">
                              {SEND_MARKETS.map(market => {
                                const isOn = draft.countries.includes(market.country)
                                return (
                                  <button
                                    key={market.key}
                                    type="button"
                                    aria-pressed={isOn}
                                    disabled={!draft.enabled}
                                    onClick={() => toggleCountry(market.country)}
                                    className={`flex h-[25px] items-center justify-center settings-chip-hover rounded-[4px] border-0 text-[13px] leading-[1.3] font-medium text-ui-white disabled:cursor-not-allowed disabled:opacity-35 ${isOn ? 'bg-brand-surface focus-visible:bg-brand-surface-hover' : 'bg-ui-control focus-visible:bg-ui-control-hover'}`}
                                  >
                                    {market.label}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        </div>
                        <div className="settings-ops-item h-[180px] text-sm">
                          <div className="settings-custom-control">
                            <h2 className="settings-plain-title m-0 text-[15px] font-medium leading-[22px] text-ui-white">정기발송 시작</h2>
                            <p className="settings-description m-0 mt-1 max-w-full text-xs font-medium text-ui-muted">정기 리포트 첫 발송 시각</p>
                            <div className="mt-auto mb-auto flex max-w-full settings-control-inset justify-center">
                              <DigitalClockPicker label="정기발송 시작" hour={saved.startHour} minute={draft.sectorSendMinute} step={saved.collectIntervalMinutes} onChange={value => updateDraft({ sectorSendMinute: value })} />
                            </div>
                          </div>
                        </div>
                        <div className="settings-ops-item h-[180px] text-sm">
                          <div className="settings-custom-control">
                            <h2 className="settings-plain-title m-0 text-[15px] font-medium leading-[22px] text-ui-white">정기발송 간격</h2>
                            <p className="settings-description m-0 mt-1 max-w-full text-xs font-medium text-ui-muted">정기 리포트 발송 간격</p>
                            <div className="mt-auto mb-auto grid max-w-full grid-cols-[minmax(0,1fr)_100px_minmax(0,1fr)] items-center settings-control-inset">
                              <div className="col-start-2">
                                <IntervalDial label="정기발송 간격" unit="분" size={100} value={draft.sectorSendIntervalMinutes} step={saved.collectIntervalMinutes} onChange={value => updateDraft({ sectorSendIntervalMinutes: value })} />
                              </div>
                              <span className="col-start-3 ml-3 inline-flex h-5 w-[42px] shrink-0 items-center justify-center rounded-[4px] bg-ui-control px-1.5 text-xs font-semibold leading-none tabular-nums text-ui-white" aria-live="polite">
                                {draft.sectorSendIntervalMinutes}분
                              </span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </SettingsPanelGroup>
              </SettingsPanel>
            </div>
          )}
        </div>
      </div>
      {isShareOpen && (
        <ScreenshotModal
          onClose={() => setIsShareOpen(false)}
          onCopy={handleCopy}
          copyLabel={copyLabel}
          isCopying={copyStatus === 'copying'}
          screenshotTarget={screenshotRef.current}
        />
      )}
    </div>
  )
}
