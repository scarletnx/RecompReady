import {
  isProgressBranch,
  type Level,
  LEVELS,
  levelCountsByDate,
  passRate,
  SCALE_TO_LEVEL,
} from './records'

// What the /progress page shows, built from plain rows so it is tested without a database.

export const PROGRESS_EMULATORS = ['ScarletNX', 'xspe'] as const

export const LEVEL_LABELS: Record<Level, string> = {
  nothing: 'Nothing',
  boots: 'Boots',
  menus: 'Menus',
  'in-game': 'In-game',
  playable: 'Playable',
  perfect: 'Perfect',
}

// Two arms of one ordered scale: orange for the levels that do not reach play (darker is worse),
// blue for the ones that do (darker is better). Each arm passes the dataviz validator's ordinal
// checks on the light and the dark surface; the table under the chart carries the same numbers.
export const LEVEL_COLORS: Record<Level, string> = {
  nothing: '#ab4501',
  boots: '#d8662a',
  menus: '#ff8f5a',
  'in-game': '#7ab4fe',
  playable: '#468de5',
  perfect: '#1f68bc',
}

// Categorical slots in fixed order (the dataviz reference palette), for line series.
export const SERIES_COLORS = [
  '#257de0',
  '#f47230',
  '#00b894',
  '#f2a600',
  '#ee7fac',
  '#008a17',
  '#6a4ce2',
  '#ec4647',
]

export interface ReportRow {
  listingId: string
  hostKind: 'pc' | 'handheld'
  emulator: string
  systemId: string
  systemName: string
  gameId: string
  gameTitle: string
  scaleLabel: string
  hostLabel: string
  fields: Record<string, unknown> // custom field values by field name
}

export interface SuiteRow {
  id: string
  emulator: string
  systemId: string
  systemName: string
  hostLabel: string
  suiteBuild: string | null
  buildCommit: string
  buildBranch: string | null
  buildDate: string // YYYY-MM-DD
  passed: number
  failed: number
  skipped: number
  details: unknown
  source: string
}

export interface EvidenceRow {
  listingId: string
  hostKind: 'pc' | 'handheld'
  emulator: string
  game: string
  level: Level
  build: string
  branch: string
  buildDate: string
  fps: number | null
  origin: string
  source: string
  host: string
  charted: boolean
}

export interface SystemSection {
  systemId: string
  systemName: string
  hosts: {
    hostKind: 'pc' | 'handheld'
    levels: { date: string; counts: Record<Level, number>; games: number }[]
    fps: { name: string; color: string; points: { x: string; y: number; label: string }[] }[]
  }[]
  suites: {
    series: { name: string; color: string; points: { x: string; y: number; label: string }[] }[]
    rows: (SuiteRow & { rate: number | null; baseline: Record<string, number> | null })[]
  }
  evidence: EvidenceRow[]
}

const str = (v: unknown): string =>
  typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export function buildSections(reports: ReportRow[], suites: SuiteRow[]): SystemSection[] {
  const systems = new Map<string, string>()
  for (const r of reports) systems.set(r.systemId, r.systemName)
  for (const s of suites) systems.set(s.systemId, s.systemName)

  return [...systems.entries()]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([systemId, systemName]) => {
      const evidence: EvidenceRow[] = reports
        .filter((r) => r.systemId === systemId)
        .flatMap((r) => {
          const level = SCALE_TO_LEVEL[r.scaleLabel]
          const buildDate = str(r.fields.build_date)
          if (!level || !/^\d{4}-\d\d-\d\d$/.test(buildDate)) return [] // not one of ours
          const branch = str(r.fields.branch)
          return [
            {
              listingId: r.listingId,
              hostKind: r.hostKind,
              emulator: r.emulator,
              game: r.gameTitle,
              level,
              build: str(r.fields.build),
              branch,
              buildDate,
              fps: num(r.fields.fps),
              origin: str(r.fields.origin),
              source: str(r.fields.source),
              host: r.hostLabel,
              charted: isProgressBranch(branch),
            },
          ]
        })
        .sort((a, b) =>
          a.buildDate === b.buildDate
            ? a.game.localeCompare(b.game)
            : a.buildDate < b.buildDate
              ? 1
              : -1,
        )

      const hosts = (['pc', 'handheld'] as const)
        .map((hostKind) => {
          const mine = evidence.filter((e) => e.hostKind === hostKind && e.charted)
          const levels = levelCountsByDate(
            mine.map((e) => ({
              gameId: `${e.emulator}\u0000${e.game}`,
              hostKind,
              level: e.level,
              buildDate: e.buildDate,
            })),
          )
          const fpsByGame = new Map<string, { x: string; y: number; label: string }[]>()
          for (const e of mine) {
            if (e.origin !== 'nightly' || e.fps === null) continue
            const name = `${e.game} (${e.emulator})`
            const list = fpsByGame.get(name) ?? []
            list.push({ x: e.buildDate, y: e.fps, label: `${e.buildDate} ${e.build}` })
            fpsByGame.set(name, list)
          }
          const fps = [...fpsByGame.entries()]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([name, points], i) => ({
              name,
              color: SERIES_COLORS[i % SERIES_COLORS.length],
              points,
            }))
          return { hostKind, levels, fps }
        })
        .filter((h) => h.levels.length > 0)

      const mySuites = suites
        .filter(
          (s) =>
            s.systemId === systemId && (s.buildBranch === null || isProgressBranch(s.buildBranch)),
        )
        .sort((a, b) => (a.buildDate < b.buildDate ? -1 : a.buildDate > b.buildDate ? 1 : 0))
      const byHost = new Map<string, { x: string; y: number; label: string }[]>()
      const rows = mySuites.map((s) => {
        const rate = passRate(s.passed, s.failed)
        const name = `${s.emulator} on ${s.hostLabel}`
        if (rate !== null) {
          const list = byHost.get(name) ?? []
          list.push({
            x: s.buildDate,
            y: Math.round(rate * 100) / 100,
            label: `${s.buildDate} ${s.buildCommit}`,
          })
          byHost.set(name, list)
        }
        const b =
          (s.details as { baseline?: Record<string, number> | null } | null)?.baseline ?? null
        return { ...s, rate, baseline: b }
      })
      const series = [...byHost.entries()].map(([name, points], i) => ({
        name,
        color: SERIES_COLORS[i % SERIES_COLORS.length],
        points,
      }))

      return { systemId, systemName, hosts, suites: { series, rows: rows.reverse() }, evidence }
    })
}

export { LEVELS }
