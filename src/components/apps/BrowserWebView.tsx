import { useCallback, useEffect, useRef } from 'react'
import { api } from '../../db/client'

export type BrowserTabState = {
  id: string
  url: string
  title: string
  canGoBack: boolean
  canGoForward: boolean
  loading: boolean
}

export function BrowserWebView({
  tab,
  active,
  register,
  onUpdate,
  onNewWindow,
}: {
  tab: BrowserTabState
  active: boolean
  register: (id: string, el: Electron.WebviewTag | null) => void
  onUpdate: (id: string, patch: Partial<BrowserTabState>) => void
  onNewWindow: (url: string) => void
}) {
  const ref = useRef<Electron.WebviewTag | null>(null)
  const lastHistoryUrl = useRef('')

  const attachRef = useCallback(
    (el: Electron.WebviewTag | null) => {
      ref.current = el
      register(tab.id, el)
    },
    [register, tab.id],
  )

  useEffect(() => {
    return () => register(tab.id, null)
  }, [register, tab.id])

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const recordHistory = (url: string, title: string) => {
      if (!url || url.startsWith('about:') || url === lastHistoryUrl.current) return
      lastHistoryUrl.current = url
      void api.browser.historyAdd({ url, title: title || url })
    }

    const syncNav = () => {
      onUpdate(tab.id, {
        url: el.getURL(),
        title: el.getTitle() || el.getURL(),
        canGoBack: el.canGoBack(),
        canGoForward: el.canGoForward(),
      })
    }

    const onStart = () => onUpdate(tab.id, { loading: true })
    const onStop = () => {
      onUpdate(tab.id, { loading: false })
      syncNav()
    }
    const onNavigate = (e: Event) => {
      const url = (e as Event & { url?: string }).url ?? el.getURL()
      const title = el.getTitle() || url
      onUpdate(tab.id, { url, title, canGoBack: el.canGoBack(), canGoForward: el.canGoForward(), loading: false })
      recordHistory(url, title)
    }
    const onTitle = (e: Event) => {
      const title = (e as Event & { title?: string }).title ?? el.getTitle()
      onUpdate(tab.id, { title: title || el.getURL() })
    }
    const onNewWin = (e: Event) => {
      e.preventDefault()
      const url = (e as Event & { url?: string }).url
      if (url) onNewWindow(url)
    }

    el.addEventListener('did-start-loading', onStart)
    el.addEventListener('did-stop-loading', onStop)
    el.addEventListener('did-navigate', onNavigate)
    el.addEventListener('did-navigate-in-page', onNavigate)
    el.addEventListener('page-title-updated', onTitle)
    el.addEventListener('new-window', onNewWin)

    return () => {
      el.removeEventListener('did-start-loading', onStart)
      el.removeEventListener('did-stop-loading', onStop)
      el.removeEventListener('did-navigate', onNavigate)
      el.removeEventListener('did-navigate-in-page', onNavigate)
      el.removeEventListener('page-title-updated', onTitle)
      el.removeEventListener('new-window', onNewWin)
    }
  }, [onNewWindow, onUpdate, tab.id])

  return (
    // @ts-expect-error Electron webview tag
    <webview
      ref={attachRef}
      src={tab.url}
      className="w-full h-full bg-white"
      style={{ display: active ? 'inline-flex' : 'none' }}
      allowpopups="false"
      webpreferences="contextIsolation=yes, javascript=yes"
    />
  )
}
