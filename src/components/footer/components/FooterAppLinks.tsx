'use client'

import { ArrowUpRight, Download } from 'lucide-react'
import { useState } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui'
import analytics from '@/lib/analytics'
import { env } from '@/lib/env'
import { cn } from '@/lib/utils'

interface ButtonState {
  isHovered: boolean
}

function LiteAppButton(props: ButtonState) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <a
          href={env.EMUREADY_LITE_GITHUB_URL}
          aria-label="Open the EmuReady App releases on GitHub"
          className="group relative inline-flex items-center justify-center gap-2 rounded-lg border border-border/25 bg-ok/15 px-4 py-2 text-left transition-all duration-200 hover:border-border/45 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => {
            analytics.conversion.appDownloadClicked({
              appName: 'EmuReady Lite',
              platform: 'android',
              location: 'footer_lite_cta',
              url: env.EMUREADY_LITE_GITHUB_URL,
            })
          }}
        >
          <div className="absolute inset-0 rounded-lg bg-ok/20 opacity-0 transition-opacity duration-300 blur-lg group-hover:opacity-100" />
          <div
            className={cn(
              'relative flex h-8 w-8 items-center justify-center rounded-full bg-ok text-primary-foreground transition-transform duration-300',
              props.isHovered ? 'scale-110 shadow-lg' : 'shadow-md',
            )}
          >
            <Download className="h-4 w-4" />
          </div>
          <div className="relative text-left">
            <p className="text-sm font-semibold text-foreground">EmuReady App</p>
            <p className="text-xs text-muted-foreground">GitHub releases</p>
          </div>
        </a>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <div className="text-center">
          <p className="font-medium mb-1">EmuReady App</p>
          <p className="text-xs text-muted-foreground">Browse the latest builds on GitHub.</p>
        </div>
      </TooltipContent>
    </Tooltip>
  )
}

function BetaAppButton(props: ButtonState) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <a
          href={env.EMUREADY_BETA_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open the EmuReady Beta app on Google Play"
          className="group relative inline-flex items-center justify-center gap-2 rounded-lg border border-border/25 bg-primary/15 px-4 py-2 text-left transition-all duration-200 hover:border-border/45 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => {
            analytics.conversion.appDownloadClicked({
              appName: 'EmuReady Beta',
              platform: 'android',
              location: 'footer_beta_cta',
              url: env.EMUREADY_BETA_URL,
            })
          }}
        >
          <div className="absolute inset-0 rounded-lg bg-primary/20 opacity-0 transition-opacity duration-300 blur-lg group-hover:opacity-100" />
          <div
            className={cn(
              'relative flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-300',
              props.isHovered ? 'scale-110 shadow-lg' : 'shadow-md',
            )}
          >
            <ArrowUpRight className="h-4 w-4" />
          </div>
          <div className="relative text-left">
            <p className="text-sm font-semibold text-foreground">EmuReady Beta App</p>
            <p className="text-xs text-muted-foreground">Google Play</p>
          </div>
        </a>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <div className="text-center">
          <p className="font-medium mb-1">EmuReady Beta</p>
          <p className="text-xs text-muted-foreground">
            Head to the Google Play Store to get the EmuReady Beta app with all the features
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  )
}

export function FooterAppLinks() {
  const [hoveredButton, setHoveredButton] = useState<'lite' | 'beta' | null>(null)

  return (
    <div className="flex flex-wrap items-center gap-3 mb-8">
      <div
        onMouseEnter={() => setHoveredButton('beta')}
        onMouseLeave={() => setHoveredButton((current) => (current === 'beta' ? null : current))}
      >
        <BetaAppButton isHovered={hoveredButton === 'beta'} />
      </div>
      <div
        onMouseEnter={() => setHoveredButton('lite')}
        onMouseLeave={() => setHoveredButton((current) => (current === 'lite' ? null : current))}
      >
        <LiteAppButton isHovered={hoveredButton === 'lite'} />
      </div>
    </div>
  )
}
