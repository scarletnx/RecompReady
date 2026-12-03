import { prisma } from '@/server/db'
import { comparePr, rowOf } from '../shared/compare'
import { runSchema } from '../shared/run.schemas'
import type { PrListed, PrRuns } from '../shared/pr'

// A pull request's runs beside main's, machine by machine and subject by subject; null when the project has
// no runs of it
export async function loadPrRuns(project: string, pr: number): Promise<PrRuns | null> {
  const source = await prisma.runSource.findUnique({
    where: { project },
    include: { emulator: true },
  })
  if (!source) return null
  const prRows = await prisma.testRun.findMany({
    where: { sourceId: source.id, buildKind: 'pr', pr },
    orderBy: { ranAt: 'asc' },
  })
  if (!prRows.length) return null
  const last = prRows[prRows.length - 1].ranAt
  const mainRows = await prisma.testRun.findMany({
    where: {
      sourceId: source.id,
      buildKind: 'main',
      ranAt: { lte: last },
      machineKey: { in: [...new Set(prRows.map((r) => r.machineKey))] },
    },
    orderBy: { ranAt: 'asc' },
  })
  const rows = (list: typeof prRows) => list.map((r) => rowOf(runSchema.parse(r.data)))
  const prRuns = rows(prRows)
  const newest = prRuns[prRuns.length - 1]
  return {
    project,
    emulator: source.emulator.name,
    pr,
    repo: newest.build.repo ?? null,
    head: newest.build.commit,
    groups: comparePr(prRuns, rows(mainRows)),
  }
}

// Each project's pull requests with runs, the newest first, and main's newest run
export async function loadPrList(): Promise<PrListed[]> {
  const sources = await prisma.runSource.findMany({
    include: { emulator: true },
    orderBy: { project: 'asc' },
  })
  return Promise.all(
    sources.map(async (source) => {
      const grouped = await prisma.testRun.groupBy({
        by: ['pr'],
        where: { sourceId: source.id, buildKind: 'pr' },
        _count: { _all: true },
        _max: { ranAt: true },
      })
      const main = await prisma.testRun.findFirst({
        where: { sourceId: source.id, buildKind: 'main' },
        orderBy: { ranAt: 'desc' },
        select: { commit: true, ranAt: true },
      })
      return {
        project: source.project,
        emulator: source.emulator.name,
        prs: grouped
          .filter((g) => g.pr !== null)
          .map((g) => ({
            pr: g.pr as number,
            runs: g._count._all,
            last: g._max.ranAt?.toISOString() ?? '',
          }))
          .sort((a, b) => b.last.localeCompare(a.last)),
        main: main ? { commit: main.commit, last: main.ranAt.toISOString() } : null,
      }
    }),
  )
}
