import { Component, type ReactNode } from 'react'
import { LoadErrorLogo } from '@/components/LoadState'
import { PageLoadError } from '@/utils/pageLoad'

interface Props { pathname: string; children: ReactNode }

// 화면 파일을 끝내 받지 못했을 때 빈 화면 대신 실패 안내를 보인다. 그 밖의 오류는 여기서 숨기지 않고 그대로 던진다.
export default class PageLoadBoundary extends Component<Props, { error: unknown }> {
  state: { error: unknown } = { error: null }

  static getDerivedStateFromError(error: unknown) {
    return { error }
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error !== null && previous.pathname !== this.props.pathname) this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (error === null) return this.props.children
    if (!(error instanceof PageLoadError)) throw error
    return <div className="flex h-screen items-center justify-center bg-ui-background"><LoadErrorLogo onRetry={() => window.location.reload()} /></div>
  }
}
