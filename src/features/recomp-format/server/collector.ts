import { logger } from '@/lib/logger'
import { collectDir } from './collect'

const EVERY_MINUTES = 10

const globalForRuns = globalThis as unknown as { runsCollector?: ReturnType<typeof setInterval> }

// With RECOMP_RUNS_DIR, the runs the host leaves there are taken at the start and every 10 minutes, one
// round at a time (a round still going when the next is due lets it pass)
export function startRunsCollector(dir: string): void {
  if (globalForRuns.runsCollector) return
  let busy = false
  const round = async () => {
    if (busy) return
    busy = true
    try {
      await collectDir(dir, (line) => logger.info(line))
    } catch (error) {
      logger.error(`runs: the round over ${dir} failed: ${(error as Error).message}`)
    } finally {
      busy = false
    }
  }
  logger.info(`runs: taken from ${dir} every ${EVERY_MINUTES} minutes`)
  void round()
  globalForRuns.runsCollector = setInterval(() => void round(), EVERY_MINUTES * 60 * 1000)
}
