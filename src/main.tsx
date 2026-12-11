import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import './index.css'
import App from './App.tsx'
import queryClient from './api/queryClient.ts'
import { normalizeAddressCase } from './utils/lowercasePath.ts'
import { migrateBrowserStorage } from './utils/storageKeys.ts'

async function enableMocking() {
  if (import.meta.env.MODE !== 'mock') return
  const { worker } = await import('./mocks/browser')
  await worker.start({ onUnhandledRequest: 'bypass' })
}

// 대문자가 섞인 주소를 화면이 읽기 전에 소문자로 바꾼다(lowercasePath.ts).
normalizeAddressCase()

// 옛 이름으로 저장된 브라우저 값을 화면이 읽기 전에 옮긴다(storageKeys.ts).
migrateBrowserStorage()

enableMocking().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </StrictMode>,
  )
})
