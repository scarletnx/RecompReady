'use client'

import Image from 'next/image'
import { cn } from '@/lib/utils'
import { useSwsPick } from './store'
import { SWS_MODES, SWS_NAMES, SWS_PICKS, SWS_SET } from '../shared/pick'

interface Props {
  // opens in the page's flow rather than over it, for a picker in a box that clips what leaves it (the footer)
  inFlow?: boolean
  className?: string
}

// SWS's picker (wimsy-core's docs/THEMES.md, "The picker"), as the forge draws it: a link to
// issues.scarletnx.dev/sws/<theme> or /<mode> for each, each theme with its Wimsy, which sets the cookie of all of
// scarletnx.dev and sends the reader back to this page, its Referer (sent whole to another https site, never to http).
// A drop-down that opens without a script; the theme's stylesheet fills the links of the pick in effect (its
// `.sws a[href$=...]` rule), and aria-current names them to a screen reader
export function SwsPicker(props: Props) {
  const pick = useSwsPick()
  const link = (value: (typeof SWS_PICKS)[number] | (typeof SWS_MODES)[number], logo: boolean) => (
    <a
      key={value}
      href={`${SWS_SET}${value}`}
      referrerPolicy="no-referrer-when-downgrade"
      aria-current={value === pick.theme || value === pick.mode ? 'true' : undefined}
      className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm text-foreground hover:bg-muted"
    >
      {logo && (
        <Image src={`${SWS_SET}logo-${value}.svg`} width={20} height={20} alt="" unoptimized />
      )}
      {SWS_NAMES[value]}
    </a>
  )
  return (
    <details className={cn('sws relative', props.className)}>
      <summary className="cursor-pointer list-none rounded-xl px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">
        Theme: {SWS_NAMES[pick.theme]}
        {pick.theme === 'default' ? '' : `, ${SWS_NAMES[pick.mode]}`}
      </summary>
      <div
        className={cn(
          'z-50 w-40 space-y-1 rounded-xl border border-border bg-popover p-2 shadow-lg',
          props.inFlow ? 'mt-2' : 'absolute right-0 top-full mt-2',
        )}
      >
        {SWS_PICKS.map((theme) => link(theme, true))}
        <hr className="border-border" />
        {SWS_MODES.map((mode) => link(mode, false))}
        {pick.theme === 'default' && (
          <p className="px-3 text-xs text-muted-foreground">Default is dark alone.</p>
        )}
      </div>
    </details>
  )
}
