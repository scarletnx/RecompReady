'use client'

import { ThemeProvider as NextThemeProvider } from 'next-themes'
import { type PropsWithChildren, useEffect, useState } from 'react'
import storageKeys from '@/data/storageKeys'
import { OldSwitch } from '@/features/sws/client/OldSwitch'
import { swsSubscribe } from '@/features/sws/client/store'
import { swsClass } from '@/features/sws/shared/pick'

// Light and dark follow the reader's SWS pick (wimsy-core's docs/THEMES.md): its mode forces the class, and Auto
// leaves it to the system. The first render on the client reads the cookie already, so the class the head's script
// set is the one next-themes keeps
function ThemeProvider(props: PropsWithChildren) {
  const [forced, setForced] = useState(() =>
    typeof document === 'undefined' ? undefined : (swsClass(document.cookie) ?? undefined),
  )
  useEffect(() => swsSubscribe(() => setForced(swsClass(document.cookie) ?? undefined)), [])
  return (
    <NextThemeProvider
      forcedTheme={forced}
      storageKey={storageKeys.themeSystem}
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <OldSwitch />
      {props.children}
    </NextThemeProvider>
  )
}

export default ThemeProvider
