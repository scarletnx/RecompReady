'use client'

import { useSyncExternalStore } from 'react'
import { swsCookies, swsPick } from '../shared/pick'

// document.cookie as a store: what changes the pick here calls swsChanged (a link to issues.scarletnx.dev leaves the
// page, and the page that comes back reads the cookie afresh)
const listeners = new Set<() => void>()

export function swsSubscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function swsChanged(): void {
  for (const listener of listeners) listener()
}

// The reader's pick; the server, which has no cookie here, renders Sepia and Auto, and the pick follows at hydration
export function useSwsPick() {
  const cookie = useSyncExternalStore(
    swsSubscribe,
    () => document.cookie,
    () => '',
  )
  const read = swsCookies(cookie)
  return swsPick(read.theme, read.mode)
}
