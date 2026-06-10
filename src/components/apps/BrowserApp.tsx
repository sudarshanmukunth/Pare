import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, type BrowserBookmarkRow, type BrowserHistoryRow } from '../../db/client'
import { BrowserWebView, type BrowserTabState } from './BrowserWebView'
import { BROWSER_HOME, isBookmarked, resolveBrowserUrl } from './browserUtils'

type SidePanel = 'none' | 'bookmarks' | 'history'

function newTabId() {
  return `tab-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`
}

function createTab(url = BROWSER_HOME): BrowserTabState {
  return {
    id: newTabId(),
    url,
    title: 'New Tab',
    canGoBack: false,
    canGoForward: false,
    loading: false,
  }
}

function btn(active = false, disabled = false) {
  return `border px-2 py-0.5 text-[11px] ${disabled ? 'opacity-40 cursor-not-allowed' : ''} ${active ? 'border-amber text-amber' : 'border-[#2a2a2a] hover:border-amber/50'}`
}

export function BrowserApp() {
  const initialTab = useMemo(() => createTab(), [])
  const [tabs, setTabs] = useState<BrowserTabState[]>(() => [initialTab])
  const [activeId, setActiveId] = useState(initialTab.id)
  const [address, setAddress] = useState(BROWSER_HOME)
  const [panel, setPanel] = useState<SidePanel>('none')
  const [bookmarks, setBookmarks] = useState<BrowserBookmarkRow[]>([])
  const [history, setHistory] = useState<BrowserHistoryRow[]>([])
  const webviews = useRef(new Map<string, Electron.WebviewTag>())
  const activeIdRef = useRef(activeId)

  useEffect(() => {
    activeIdRef.current = activeId
  }, [activeId])

  const activeTab = useMemo(() => tabs.find((t) => t.id === activeId) ?? null, [activeId, tabs])

  const registerWebview = useCallback((id: string, el: Electron.WebviewTag | null) => {
    if (el) webviews.current.set(id, el)
    else webviews.current.delete(id)
  }, [])

  const updateTab = useCallback((id: string, patch: Partial<BrowserTabState>) => {
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    if (id === activeIdRef.current && patch.url) setAddress(patch.url)
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [b, h] = await Promise.all([api.browser.bookmarksList(), api.browser.historyList(200)])
      if (!cancelled) {
        setBookmarks(b)
        setHistory(h)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function refreshLists() {
    const [b, h] = await Promise.all([api.browser.bookmarksList(), api.browser.historyList(200)])
    setBookmarks(b)
    setHistory(h)
  }

  function addTab(url = BROWSER_HOME) {
    const tab = createTab(url)
    setTabs((prev) => [...prev, tab])
    setActiveId(tab.id)
    setAddress(url)
    setPanel('none')
  }

  function closeTab(id: string) {
    setTabs((prev) => {
      if (prev.length <= 1) return prev
      const next = prev.filter((t) => t.id !== id)
      if (activeId === id) setActiveId(next[next.length - 1]?.id ?? '')
      return next
    })
    webviews.current.delete(id)
  }

  function navigate(url: string) {
    const resolved = resolveBrowserUrl(url)
    setAddress(resolved)
    const el = webviews.current.get(activeId)
    if (el) el.loadURL(resolved)
    else updateTab(activeId, { url: resolved })
  }

  function goBack() {
    webviews.current.get(activeId)?.goBack()
  }

  function goForward() {
    webviews.current.get(activeId)?.goForward()
  }

  function reload() {
    webviews.current.get(activeId)?.reload()
  }

  async function toggleBookmark() {
    if (!activeTab?.url) return
    if (isBookmarked(activeTab.url, bookmarks)) {
      const hit = bookmarks.find((b) => b.url === activeTab.url)
      if (hit) await api.browser.bookmarkDelete(hit.id)
    } else {
      await api.browser.bookmarkAdd({
        id: `BM${Date.now().toString(16)}`,
        title: activeTab.title || activeTab.url,
        url: activeTab.url,
        created_at: new Date().toISOString(),
      })
    }
    await refreshLists()
  }

  const bookmarkActive = activeTab ? isBookmarked(activeTab.url, bookmarks) : false

  return (
    <div className="h-full flex flex-col bg-[#0d0d0d] text-xs">
      <div className="flex items-center gap-1 px-2 py-1 border-b border-[#2a2a2a] bg-[#111]">
        <button type="button" className={btn()} disabled={!activeTab?.canGoBack} onClick={goBack} title="Back">
          ←
        </button>
        <button type="button" className={btn()} disabled={!activeTab?.canGoForward} onClick={goForward} title="Forward">
          →
        </button>
        <button type="button" className={btn()} onClick={reload} title="Refresh">
          ↻
        </button>
        <button type="button" className={btn()} onClick={() => navigate(BROWSER_HOME)} title="Home (DuckDuckGo)">
          ⌂
        </button>
        <form
          className="flex-1 flex min-w-0"
          onSubmit={(e) => {
            e.preventDefault()
            navigate(address)
          }}
        >
          <input
            className="flex-1 min-w-0 bg-bg border border-[#2a2a2a] px-2 py-1"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Search with DuckDuckGo or enter URL"
          />
        </form>
        <button type="button" className={btn(bookmarkActive)} onClick={() => void toggleBookmark()} title="Bookmark">
          ★
        </button>
        <button type="button" className={btn(panel === 'bookmarks')} onClick={() => setPanel((p) => (p === 'bookmarks' ? 'none' : 'bookmarks'))}>
          Bookmarks
        </button>
        <button type="button" className={btn(panel === 'history')} onClick={() => setPanel((p) => (p === 'history' ? 'none' : 'history'))}>
          History
        </button>
        <button type="button" className={btn()} onClick={() => addTab()}>
          + Tab
        </button>
      </div>

      <div className="h-7 flex items-stretch border-b border-[#2a2a2a] bg-[#0f0f0f] overflow-x-auto">
        {tabs.map((t) => (
          <div
            key={t.id}
            className={`flex items-center shrink-0 border-r border-[#2a2a2a] ${t.id === activeId ? 'bg-[#1a1810] text-amber' : 'bg-[#111] hover:bg-[#1a1a1a]'}`}
          >
            <button
              type="button"
              className="px-2 py-1 max-w-[160px] truncate"
              onClick={() => {
                setActiveId(t.id)
                setAddress(t.url)
              }}
            >
              {t.loading ? '… ' : ''}
              {t.title || 'New Tab'}
            </button>
            <button
              type="button"
              className="px-1.5 py-1 hover:text-error text-muted"
              disabled={tabs.length <= 1}
              onClick={() => closeTab(t.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 relative">
          {tabs.map((t) => (
            <BrowserWebView
              key={t.id}
              tab={t}
              active={t.id === activeId}
              register={registerWebview}
              onUpdate={updateTab}
              onNewWindow={(url) => addTab(url)}
            />
          ))}
        </div>

        {panel !== 'none' ? (
          <aside className="w-56 shrink-0 border-l border-[#2a2a2a] bg-[#111] flex flex-col min-h-0">
            <div className="px-2 py-1.5 border-b border-[#2a2a2a] text-amber flex items-center justify-between">
              <span>{panel === 'bookmarks' ? 'Bookmarks' : 'History'}</span>
              {panel === 'history' ? (
                <button type="button" className="text-muted hover:text-error" onClick={() => void api.browser.historyClear().then(refreshLists)}>
                  clear
                </button>
              ) : null}
            </div>
            <div className="flex-1 overflow-auto">
              {panel === 'bookmarks'
                ? bookmarks.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className="block w-full text-left px-2 py-2 border-b border-[#1a1a1a] hover:bg-[#1a1a1a]"
                      onClick={() => navigate(b.url)}
                    >
                      <div className="truncate text-amber">{b.title}</div>
                      <div className="truncate text-muted text-[10px]">{b.url}</div>
                    </button>
                  ))
                : history.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className="block w-full text-left px-2 py-2 border-b border-[#1a1a1a] hover:bg-[#1a1a1a]"
                      onClick={() => navigate(h.url)}
                    >
                      <div className="truncate">{h.title || h.url}</div>
                      <div className="truncate text-muted text-[10px]">
                        {new Date(h.visited_at).toLocaleString()}
                      </div>
                    </button>
                  ))}
              {panel === 'bookmarks' && bookmarks.length === 0 ? <div className="p-2 text-muted">No bookmarks yet</div> : null}
              {panel === 'history' && history.length === 0 ? <div className="p-2 text-muted">No history yet</div> : null}
            </div>
          </aside>
        ) : null}
      </div>

      <div className="h-5 px-2 border-t border-[#2a2a2a] bg-[#111] text-[10px] text-muted flex items-center justify-between">
        <span>{activeTab?.loading ? 'Loading…' : 'Ready'}</span>
        <span>DuckDuckGo default · Chromium webview</span>
      </div>
    </div>
  )
}
