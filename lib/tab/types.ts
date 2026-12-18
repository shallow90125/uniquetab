export type TabOpError = 'tab-not-found' | 'timeout' | 'unknown'

export type TabSnapshot = {
  id?: number
  pinned: boolean
  title?: string
  url?: string
  windowId?: number
}

export type TabChangeInfo = {
  pinned?: boolean
  status?: string
  url?: string
}
