/* eslint-disable @typescript-eslint/no-unused-vars */
declare namespace Electron {
  interface WebviewTag extends HTMLElement {
    src: string
    loadURL: (url: string) => void
    goBack: () => void
    goForward: () => void
    reload: () => void
    canGoBack: () => boolean
    canGoForward: () => boolean
    getURL: () => string
    getTitle: () => string
  }
}

export {}
