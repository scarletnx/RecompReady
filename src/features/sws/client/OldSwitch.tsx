'use client'

import { useEffect } from 'react'
import storageKeys from '@/data/storageKeys'
import toast from '@/lib/toast'
import { swsChanged } from './store'
import { swsCookieLine, swsCookies, SWS_NAMES } from '../shared/pick'

// The app's old light and dark switch kept its choice in localStorage; SWS's mode cookie holds it now. A reader who
// chose Light or Dark there and has no mode yet gets that mode, once, and is told so; the old key goes either way
export function OldSwitch() {
  useEffect(() => {
    const old = localStorage.getItem(storageKeys.theme)
    if (old === null) return
    localStorage.removeItem(storageKeys.theme)
    if ((old !== 'light' && old !== 'dark') || swsCookies(document.cookie).mode !== null) return
    document.cookie = swsCookieLine('sws_mode', old, window.location)
    const sheet = document.querySelector<HTMLLinkElement>('link[href^="/sws/theme.css"]')
    if (sheet) sheet.href = `/sws/theme.css?mode=${old}`
    swsChanged()
    const read = swsCookies(document.cookie)
    toast.info(
      `${SWS_NAMES[old]}, chosen on this site's old light and dark switch, is now your theme's mode${
        read.mode === old
          ? ''
          : `: this browser kept no cookie for it, so the mode in effect is ${SWS_NAMES.auto}`
      }. The Theme menu changes it on every scarletnx.dev site.`,
      { duration: 10000 },
    )
  }, [])
  return null
}
