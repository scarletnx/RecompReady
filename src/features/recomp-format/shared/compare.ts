import type { RecompRun } from './run.schemas'

// How a pull request's runs are set beside main's (docs/format/README.md, "How RecompReady compares two
// builds"): machine by machine and subject by subject, each side all of its rounds.

export interface RunRow {
  id: string
  build: RecompRun['build']
  machineKey: string
  machineLabel: string
  subjectKey: string
  subjectLabel: string
  kind: 'suite' | 'game'
  ranAt: string
  seconds: number | null
  round: number | null
  outcome: string
  cases: { suite: string; name: string; result: string; ms?: number | null }[]
  fps: number[]
  fpsWindow: number | null
  cpu: { interval: number; process: number[]; threads: Record<string, number[]> } | null
  memory: { interval: number; rss: number[] } | null
  source: string | null
}

// A machine as the format names it: its key, else all of its fields
export function machineKeyOf(m: RecompRun['machine']): string {
  if (m.key) return `key:${m.key}`
  return [m.kind, m.os, m.os_version, m.cpu, m.gpu, m.driver, m.driver_version]
    .map((v) => v ?? '')
    .join('|')
}
export function machineLabelOf(m: RecompRun['machine']): string {
  const os = {
    linux: 'Linux',
    windows: 'Windows',
    macos: 'macOS',
    freebsd: 'FreeBSD',
    android: 'Android',
    ios: 'iOS',
    other: 'other OS',
  }[m.os]
  const gpu = m.gpu
    ? `, ${m.gpu}${m.driver ? ` (${m.driver}${m.driver_version ? ` ${m.driver_version}` : ''})` : ''}`
    : ''
  return `${m.key ? `${m.key}: ` : ''}${os}, ${m.cpu}${gpu}`
}

// A run as a row the comparison reads
export function rowOf(run: RecompRun): RunRow {
  const subject =
    run.kind === 'suite'
      ? {
          key: `suite:${run.suite.name}:${run.suite.version}:${run.suite.mode ?? ''}`,
          label: `${run.suite.name} ${run.suite.version}${run.suite.mode ? ` (${run.suite.mode})` : ''}`,
        }
      : { key: `game:${run.game.key}`, label: run.game.title ?? run.game.key }
  return {
    id: run.id,
    build: run.build,
    machineKey: machineKeyOf(run.machine),
    machineLabel: machineLabelOf(run.machine),
    subjectKey: subject.key,
    subjectLabel: subject.label,
    kind: run.kind,
    ranAt: run.ran_at,
    seconds: run.seconds ?? null,
    round: run.round ?? null,
    outcome: run.outcome,
    cases: run.kind === 'suite' ? run.suite.cases : [],
    fps: run.kind === 'game' ? (run.game.frames?.fps ?? []) : [],
    fpsWindow: run.kind === 'game' ? (run.game.frames?.window_s ?? null) : null,
    cpu: run.cpu
      ? {
          interval: run.cpu.interval_s,
          process: run.cpu.process_pct,
          threads: run.cpu.threads ?? {},
        }
      : null,
    memory: run.memory ? { interval: run.memory.interval_s, rss: run.memory.rss_mib } : null,
    source: run.source?.url ?? null,
  }
}

export type Verdict = 'faster' | 'slower' | 'same' | 'one round'
// Lower is better (a case's ms): faster only when every PR value is below every main value. A side of one value
// has no noise band: no verdict, "one round"
export function verdictLowerBetter(main: number[], pr: number[]): Verdict {
  if (!main.length || !pr.length) return 'same'
  if (main.length < 2 || pr.length < 2) return 'one round'
  if (Math.max(...pr) < Math.min(...main)) return 'faster'
  if (Math.min(...pr) > Math.max(...main)) return 'slower'
  return 'same'
}
// Higher is better (frames a second)
export function verdictHigherBetter(main: number[], pr: number[]): Verdict {
  const flipped = verdictLowerBetter(
    main.map((v) => -v),
    pr.map((v) => -v),
  )
  return flipped
}
export function median(values: number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export interface CaseChange {
  suite: string
  name: string
  main: string
  pr: string
}
export interface Unstable {
  suite: string
  name: string
  side: 'main' | 'pr'
  results: string[]
}
export interface Timed {
  suite: string
  name: string
  main: number[]
  pr: number[]
  mainIds: string[] // the run of each of main's values
  prIds: string[]
  verdict: Verdict
}
export interface Group {
  machineKey: string
  machineLabel: string
  subjectKey: string
  subjectLabel: string
  kind: 'suite' | 'game'
  pr: RunRow[]
  main: RunRow[]
  mainCommit: string | null
  mainWhy: string // which main runs were taken, and why
  counts: { main: Record<string, number>[]; pr: Record<string, number>[] }
  changed: CaseChange[]
  unstable: Unstable[]
  timed: Timed[] // the faster and the slower; the rest are the same within the noise, or of one round
  timedAll: Timed[] // every case timed on both sides, whatever its verdict
  timedSame: number
  timedOneRound: number // timed on a side by one run alone: no verdict
  fps: { main: (number | null)[]; pr: (number | null)[]; verdict: Verdict } | null
  oneRound: boolean // a side has a single run: no noise band
}

function countsOf(row: RunRow): Record<string, number> {
  const c: Record<string, number> = { pass: 0, fail: 0, skip: 0, crash: 0 }
  for (const k of row.cases) c[k.result] = (c[k.result] ?? 0) + 1
  return c
}

// The main runs a group's PR runs are set beside: every run, on that machine and subject, of the newest main
// commit that ran there at or before the PR's last run, so that an A/B's main rounds between the PR's are its base
export function mainSide(
  prRuns: RunRow[],
  mainRuns: RunRow[],
): { runs: RunRow[]; commit: string | null; why: string } {
  const last = prRuns.map((r) => r.ranAt).sort()[prRuns.length - 1]
  const before = mainRuns.filter((r) => r.ranAt <= last)
  if (!before.length)
    return {
      runs: [],
      commit: null,
      why: "no run of main on this machine and subject at or before the pull request's last run",
    }
  const newest = before.reduce((a, r) => (r.ranAt > a.ranAt ? r : a), before[0])
  const commit = newest.build.commit
  const runs = mainRuns
    .filter((r) => r.build.commit === commit)
    .sort((a, b) => a.ranAt.localeCompare(b.ranAt))
  return {
    runs,
    commit,
    why: `every run of ${commit.slice(0, 7)} here (${runs.map((r) => r.id).join(', ')}), main's newest commit that ran on this machine and subject at or before the pull request's last run`,
  }
}

export function compareGroup(prRuns: RunRow[], mainRuns: RunRow[]): Group {
  const head = prRuns[0]
  const side = mainSide(prRuns, mainRuns)
  const group: Group = {
    machineKey: head.machineKey,
    machineLabel: head.machineLabel,
    subjectKey: head.subjectKey,
    subjectLabel: head.subjectLabel,
    kind: head.kind,
    pr: prRuns,
    main: side.runs,
    mainCommit: side.commit,
    mainWhy: side.why,
    counts: { main: side.runs.map(countsOf), pr: prRuns.map(countsOf) },
    changed: [],
    unstable: [],
    timed: [],
    timedAll: [],
    timedSame: 0,
    timedOneRound: 0,
    fps: null,
    oneRound: prRuns.length < 2 || side.runs.length < 2,
  }
  if (head.kind === 'game') {
    const main = side.runs.map((r) => median(r.fps))
    const pr = prRuns.map((r) => median(r.fps))
    group.fps = {
      main,
      pr,
      verdict: verdictHigherBetter(
        main.filter((v): v is number => v !== null),
        pr.filter((v): v is number => v !== null),
      ),
    }
    return group
  }
  const byCase = (rows: RunRow[]) => {
    const m = new Map<
      string,
      { suite: string; name: string; results: string[]; ms: number[]; ids: string[] }
    >()
    for (const row of rows)
      for (const c of row.cases) {
        const key = `${c.suite}\u0000${c.name}`
        const e = m.get(key) ?? { suite: c.suite, name: c.name, results: [], ms: [], ids: [] }
        e.results.push(c.result)
        if (typeof c.ms === 'number') {
          e.ms.push(c.ms)
          e.ids.push(row.id)
        }
        m.set(key, e)
      }
    return m
  }
  const prCases = byCase(prRuns)
  const mainCases = byCase(side.runs)
  for (const [key, p] of prCases) {
    const m = mainCases.get(key)
    const pSet = [...new Set(p.results)]
    if (pSet.length > 1)
      group.unstable.push({ suite: p.suite, name: p.name, side: 'pr', results: pSet })
    if (!m) continue
    const mSet = [...new Set(m.results)]
    if (mSet.length > 1)
      group.unstable.push({ suite: p.suite, name: p.name, side: 'main', results: mSet })
    if (pSet.length === 1 && mSet.length === 1 && pSet[0] !== mSet[0])
      group.changed.push({ suite: p.suite, name: p.name, main: mSet[0], pr: pSet[0] })
    if (p.ms.length && m.ms.length) {
      const verdict = verdictLowerBetter(m.ms, p.ms)
      const timed = {
        suite: p.suite,
        name: p.name,
        main: m.ms,
        pr: p.ms,
        mainIds: m.ids,
        prIds: p.ids,
        verdict,
      }
      group.timedAll.push(timed)
      if (verdict === 'same') group.timedSame += 1
      else if (verdict === 'one round') group.timedOneRound += 1
      else group.timed.push(timed)
    }
  }
  return group
}

// Every group of a pull request's runs, by machine then subject
export function comparePr(prRuns: RunRow[], mainRuns: RunRow[]): Group[] {
  const groups = new Map<string, RunRow[]>()
  for (const r of prRuns) {
    const key = `${r.machineKey}\u0000${r.subjectKey}`
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  return [...groups.values()]
    .map((runs) =>
      compareGroup(
        runs,
        mainRuns.filter(
          (m) => m.machineKey === runs[0].machineKey && m.subjectKey === runs[0].subjectKey,
        ),
      ),
    )
    .sort(
      (a, b) =>
        a.machineLabel.localeCompare(b.machineLabel) ||
        a.subjectLabel.localeCompare(b.subjectLabel),
    )
}
