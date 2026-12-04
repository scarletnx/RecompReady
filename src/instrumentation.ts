import * as Sentry from '@sentry/nextjs'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'

export async function register() {
  if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('../sentry.server.config')
    const { initializeServerOnce } = await import('./server/init')
    await initializeServerOnce()
    if (process.env.RECOMP_RUNS_DIR) {
      const { startRunsCollector } = await import('./features/recomp-format/server/collector')
      startRunsCollector(process.env.RECOMP_RUNS_DIR)
    }
  }
}

export const onRequestError = Sentry.captureRequestError
