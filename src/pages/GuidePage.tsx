import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import DocumentPageLayout from '@/components/DocumentPageLayout'
import { InfoPageHeading, InfoSection } from '@/components/InfoDocument'
import TaxonomyBadge from '@/components/TaxonomyBadge'
import { useIsNarrowScreen } from '@/hooks/useIsNarrowScreen'
import { SECTOR_KOREA } from '@/utils/customRoutes'
import { withMineMode } from '@/utils/modeParam'

const destinations = [
  { title: '히트맵', links: [{ label: '국내증시', to: '/map/korea' }, { label: '코스피', to: '/map/korea/kospi' }, { label: '코스닥', to: '/map/korea/kosdaq' }] },
  { title: '등락률 그래프', links: [{ label: '국내증시', to: '/graph/korea' }, { label: '코스피', to: '/graph/korea/kospi' }, { label: '코스닥', to: '/graph/korea/kosdaq' }] },
]

type GuideFigure = { badge: ReactNode; image: string; alt: string; text: string }

// 앞뒤를 견주는 그림 두 장 — PC는 좌우로 나란히, MOBILE은 위아래로 놓는다(2026-12-16 디자인 개선).
// 그림은 모두 2026-12-14 종가이고 MAP은 스크린샷 창의 MOBILE 이미지, GRAPH는 MOBILE 화면이다. 바꿀 때는 다섯 장을 함께 바꾸고 글도 그림에 맞춘다.
function GuideCompare({ label, figures }: { label: string; figures: readonly [GuideFigure, GuideFigure] }) {
  return (
    <div role="group" aria-label={label} className="!mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
      {figures.map(figure => (
        <figure key={figure.image} className="m-0 flex flex-col rounded-xl bg-ui-panel p-3">
          <div className="flex h-6 items-center justify-center text-sm font-bold">{figure.badge}</div>
          <img src={`/images/guide/${figure.image}.webp`} alt={figure.alt} width={1080} height={1728} className="mt-3 block h-auto w-full rounded-lg" loading="lazy" draggable={false} />
          <figcaption className="flex flex-1 items-center justify-center break-keep px-2 pb-1 pt-3 text-center text-sm leading-relaxed text-ui-text">{figure.text}</figcaption>
        </figure>
      ))}
    </div>
  )
}

// Mode 배지와 같은 모양의 이름표(시가총액 반영 50% 등).
function GuideBadge({ name, value }: { name: string; value: string }) {
  return (
    <span className="flex h-6">
      <span className="flex items-center bg-brand px-1.5 text-ui-background">{name}</span>
      <span className="flex items-center bg-brand-surface px-1.5 text-ui-white">{value}</span>
    </span>
  )
}

export default function GuidePage() {
  const isNarrow = useIsNarrowScreen()
  return (
    <div className={isNarrow ? 'bg-ui-background' : undefined}>
    <DocumentPageLayout
      title="GUIDE"
      panelDescription="나만의 분류로 시장 흐름 관찰하기"
      heading={(
        <InfoPageHeading
          flushBottom
          title="가이드"
          summary="국내증시의 업종 분류로는 놓치기 쉬운 시장의 흐름을 나만의 분류로 관찰해 보세요."
        />
      )}
    >
      <article className="mx-auto w-full max-w-4xl space-y-8">
        <InfoSection number="1" title="분류를 내 기준으로 새롭게 구성">
          <p>서로 다른 업종에 있는 종목도 내 기준으로 새롭게 묶어서 볼 수 있습니다. 원치 않는 그룹은 지도에서 숨길 수도 있습니다.</p>
          <GuideCompare
            label="한국거래소와 MARKETRY 분류 비교"
            figures={[{
              badge: <TaxonomyBadge taxonomy="KRX" />,
              image: 'mobile-map-exchange',
              alt: '한국거래소 분류 히트맵: 삼성전자와 SK하이닉스는 전기/전자, SK스퀘어와 SK는 금융, 삼성생명과 삼성화재는 보험에 나뉘어 있다',
              text: '삼성·SK 그룹 종목이 전기/전자, 금융, 보험 등에 흩어져 있습니다.',
            }, {
              badge: <TaxonomyBadge taxonomy="MARKETRY" />,
              image: 'mobile-map-marketry',
              alt: 'MARKETRY 분류 히트맵: 메모리 대분류 아래 삼성 그룹과 SK 그룹으로 종목이 모여 있다',
              text: '메모리 대분류 아래 삼성 그룹과 SK 그룹으로 모아 흐름을 한눈에 봅니다.',
            }]}
          />
          {/* 섹터 화면의 주소 규칙(?mode=MINE): 로그인했으면 내 기준으로 열고, 비로그인이면 로그인 안내를 띄운다. 모바일은 커스텀 화면이 없어 안내만 한다. */}
          <div className="!mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ui-panel px-4 py-3">
            <p>다른 방식이 떠오르면 직접 그룹을 분류해 보세요.</p>
            {isNarrow ? (
              <p className="text-ui-muted">내 그룹 설정은 PC 화면에서 할 수 있습니다.</p>
            ) : (
              <Link to={withMineMode(SECTOR_KOREA)} className="inline-flex h-9 items-center rounded-md bg-brand-surface px-4 text-sm font-bold text-ui-white hover:bg-brand-surface-hover focus-visible:bg-brand-surface-hover">
                내 그룹 설정하기
              </Link>
            )}
          </div>
        </InfoSection>

        <InfoSection number="2" title="초대형주에 가려진 흐름 보기">
          <p>종목 박스 크기를 조절하면 상대적으로 작은 종목들의 움직임도 비교하기 쉬워집니다.</p>
          <GuideCompare
            label="시가총액 반영 비율 비교"
            figures={[{
              badge: <GuideBadge name="시가총액 반영" value="100%" />,
              image: 'mobile-map-size-100',
              alt: '시가총액을 100% 반영해 삼성전자와 SK하이닉스가 절반 넘게 차지한 히트맵',
              text: '초대형주가 지도를 크게 차지해 작은 종목의 흐름이 잘 드러나지 않습니다.',
            }, {
              badge: <GuideBadge name="시가총액 반영" value="50%" />,
              image: 'mobile-map-marketry',
              alt: '시가총액 반영을 50%로 낮춰 여러 그룹과 종목이 넓게 보이는 히트맵',
              text: '초대형주의 크기가 줄어 다른 종목과 그룹의 흐름도 잘 보입니다.',
            }]}
          />
        </InfoSection>

        <InfoSection number="3" title="히트맵과 등락률 그래프">
          <p>히트맵은 종목별 움직임과 그룹 구성을 한눈에 보여주고, 그래프는 직접 분류한 그룹의 등락률을 비교합니다.</p>
          <GuideCompare
            label="그룹 분류 단계별 등락률 그래프 비교"
            figures={[{
              badge: <GuideBadge name="그룹 분류 단계" value="대분류" />,
              image: 'mobile-graph-major',
              alt: '헬스케어, 배터리, 경기 소비재 등 대분류 그룹의 등락률을 비교하는 그래프',
              text: '헬스케어, 배터리처럼 큰 그룹의 등락률을 비교합니다.',
            }, {
              badge: <GuideBadge name="그룹 분류 단계" value="중분류" />,
              image: 'mobile-graph-middle',
              alt: '경기 소비재 안의 미용, 엔터, 게임 등 중분류 그룹의 등락률을 비교하는 그래프',
              text: '경기 소비재 안의 미용, 엔터처럼 더 세부적인 그룹을 비교합니다.',
            }]}
          />
          <nav aria-label="시장 지도와 그래프" className="!mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {destinations.map(group => (
              <div key={group.title} className="rounded-xl bg-ui-panel p-3">
                <h3 className="m-0 text-center text-sm font-bold text-ui-white">{group.title}</h3>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {group.links.map(({ label, to }) => (
                    <Link key={to} to={to} aria-label={`${label} ${group.title}`} className="flex h-10 items-center justify-center rounded-md bg-ui-control text-sm font-bold text-ui-white hover:bg-ui-control-hover focus-visible:bg-ui-control-hover">
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </InfoSection>
      </article>
    </DocumentPageLayout>
    </div>
  )
}
