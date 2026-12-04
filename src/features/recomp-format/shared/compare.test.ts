import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  comparePr,
  mainSide,
  median,
  rowOf,
  verdictHigherBetter,
  verdictLowerBetter,
  type RunRow,
} from './compare'
import { runSchema, type RecompRun } from './run.schemas'

const example = (name: string): RecompRun =>
  runSchema.parse(
    JSON.parse(readFileSync(join(process.cwd(), 'docs', 'format', 'examples', name), 'utf8')),
  )

// a suite's run of build on the example's machine, its cases' results and times given
function suiteRun(
  id: string,
  build: RecompRun['build'],
  ranAt: string,
  cases: [string, string, number | null][],
): RunRow {
  const run = example('amberlith-run.json')
  if (run.kind !== 'suite') throw new Error('the example is a suite')
  return rowOf({
    ...run,
    id,
    build,
    ran_at: ranAt,
    suite: {
      ...run.suite,
      cases: cases.map(([name, result, ms]) => ({
        suite: 's',
        name,
        result: result as 'pass',
        ms,
      })),
    },
  })
}
const MAIN_A = { kind: 'main' as const, commit: 'aaaaaaa' }
const MAIN_B = { kind: 'main' as const, commit: 'bbbbbbb' }
const PR = { kind: 'pr' as const, pr: 3197, commit: 'ccccccc' }

describe('the comparison of two builds', () => {
  it('calls faster or slower only past the noise', () => {
    expect(verdictLowerBetter([10, 11], [8, 9])).toBe('faster')
    expect(verdictLowerBetter([10, 11], [12, 13])).toBe('slower')
    expect(verdictLowerBetter([10, 12], [11, 13])).toBe('same')
    expect(verdictLowerBetter([], [1])).toBe('same')
    // a side of one run has no noise band: never faster or slower
    expect(verdictLowerBetter([10], [8, 9])).toBe('one round')
    expect(verdictLowerBetter([10, 11], [30])).toBe('one round')
    expect(verdictHigherBetter([30], [60])).toBe('one round')
    expect(verdictHigherBetter([30, 31], [59, 60])).toBe('faster')
    expect(verdictHigherBetter([59, 60], [30, 31])).toBe('slower')
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
    expect(median([])).toBeNull()
  })

  it("takes every run of main's newest commit that ran at or before the pull request's last", () => {
    // an interleaved A/B: main and PR rounds alternate, a main round after the PR's last too
    const pr = [
      suiteRun('p1', PR, '2026-12-03T22:00:00Z', []),
      suiteRun('p2', PR, '2026-12-03T22:20:00Z', []),
    ]
    const old = suiteRun('m1', MAIN_A, '2026-12-01T10:00:00Z', [])
    const base1 = suiteRun('m2', MAIN_B, '2026-12-03T21:50:00Z', [])
    const base2 = suiteRun('m3', MAIN_B, '2026-12-03T22:10:00Z', [])
    const base3 = suiteRun('m4', MAIN_B, '2026-12-03T22:30:00Z', [])
    const later = suiteRun('m5', MAIN_A, '2026-12-04T00:00:00Z', [])
    const side = mainSide(pr, [old, base3, base1, later, base2])
    expect(side.commit).toBe('bbbbbbb')
    expect(side.runs.map((r) => r.id)).toEqual(['m2', 'm3', 'm4'])
    expect(side.why).toBe(
      "every run of bbbbbbb here (m2, m3, m4), main's newest commit that ran on this machine and subject at or before the pull request's last run",
    )
    expect(mainSide(pr, [later]).runs).toEqual([])
    expect(mainSide(pr, [later]).why).toBe(
      "no run of main on this machine and subject at or before the pull request's last run",
    )
  })

  it('judges no timed case when a side has one run, and counts them', () => {
    const main = [suiteRun('m1', MAIN_A, '2026-12-03T20:00:00Z', [['t', 'pass', 10]])]
    const pr = [
      suiteRun('p1', PR, '2026-12-03T22:00:00Z', [['t', 'pass', 20]]),
      suiteRun('p2', PR, '2026-12-03T22:10:00Z', [['t', 'pass', 21]]),
    ]
    const [group] = comparePr(pr, main)
    expect(group.oneRound).toBe(true)
    expect(group.timed).toEqual([])
    expect([group.timedSame, group.timedOneRound]).toEqual([0, 1])
  })

  it('names the cases whose result changed, the unstable ones and the timed ones past the noise', () => {
    const main = [
      suiteRun('m1', MAIN_A, '2026-12-03T20:00:00Z', [
        ['fixed', 'fail', null],
        ['broken', 'pass', null],
        ['flaky', 'pass', null],
        ['quick', 'pass', 10],
        ['slow', 'pass', 10],
        ['level', 'pass', 10],
      ]),
      suiteRun('m2', MAIN_A, '2026-12-03T20:10:00Z', [
        ['fixed', 'fail', null],
        ['broken', 'pass', null],
        ['flaky', 'fail', null],
        ['quick', 'pass', 11],
        ['slow', 'pass', 11],
        ['level', 'pass', 12],
      ]),
    ]
    const pr = [
      suiteRun('p1', PR, '2026-12-03T22:00:00Z', [
        ['fixed', 'pass', null],
        ['broken', 'crash', null],
        ['flaky', 'pass', null],
        ['quick', 'pass', 8],
        ['slow', 'pass', 14],
        ['level', 'pass', 11],
      ]),
      suiteRun('p2', PR, '2026-12-03T22:10:00Z', [
        ['fixed', 'pass', null],
        ['broken', 'crash', null],
        ['flaky', 'pass', null],
        ['quick', 'pass', 9],
        ['slow', 'pass', 13],
        ['level', 'pass', 11.5],
      ]),
    ]
    const [group] = comparePr(pr, main)
    expect(group.mainCommit).toBe('aaaaaaa')
    expect(group.oneRound).toBe(false)
    expect(group.changed).toEqual([
      { suite: 's', name: 'fixed', main: 'fail', pr: 'pass' },
      { suite: 's', name: 'broken', main: 'pass', pr: 'crash' },
    ])
    expect(group.unstable).toEqual([
      { suite: 's', name: 'flaky', side: 'main', results: ['pass', 'fail'] },
    ])
    expect(group.timed.map((t) => [t.name, t.verdict])).toEqual([
      ['quick', 'faster'],
      ['slow', 'slower'],
    ])
    expect(group.timedSame).toBe(1)
    expect(group.counts.pr[0]).toEqual({ pass: 5, fail: 0, skip: 0, crash: 1 })
    expect(group.timedAll.map((t) => [t.name, t.verdict])).toEqual([
      ['quick', 'faster'],
      ['slow', 'slower'],
      ['level', 'same'],
    ])
    expect(group.timedAll[2]).toMatchObject({
      main: [10, 12],
      mainIds: ['m1', 'm2'],
      pr: [11, 11.5],
      prIds: ['p1', 'p2'],
    })
  })

  it("keeps a run's memory samples, and none when it sent none", () => {
    const run = example('amberlith-run.json')
    expect(rowOf(run).memory).toEqual({ interval: 0.5, rss: [129.7, 135.1, 140.2, 141.0] })
    expect(rowOf({ ...run, memory: undefined }).memory).toBeNull()
  })

  it("sets a game's frames a second side by side, a run each, and says when a side has one round", () => {
    const game = example('game-run.json')
    if (game.kind !== 'game') throw new Error('the example is a game')
    const withFps = (id: string, build: RecompRun['build'], ranAt: string, fps: number[]) =>
      rowOf({
        ...game,
        id,
        build,
        ran_at: ranAt,
        game: { ...game.game, frames: { window_s: 5, fps } },
      })
    const [group] = comparePr(
      [withFps('p1', PR, '2026-12-03T22:00:00Z', [58, 59, 60])],
      [withFps('m1', MAIN_A, '2026-12-03T20:00:00Z', [30, 31, 32])],
    )
    expect(group.fps).toEqual({ main: [31], pr: [59], verdict: 'one round' })
    expect(group.oneRound).toBe(true)
  })

  it('keeps machines and subjects apart, and a PR run with no main run alone', () => {
    const pr = suiteRun('p1', PR, '2026-12-03T22:00:00Z', [['a', 'pass', null]])
    const elsewhere = {
      ...pr,
      id: 'p2',
      machineKey: 'key:other',
      machineLabel: 'other: Linux, CPU',
    }
    const groups = comparePr([pr, elsewhere], [])
    expect(groups.map((g) => [g.machineLabel.split(':')[0], g.pr.length, g.main.length])).toEqual([
      ['devola', 1, 0],
      ['other', 1, 0],
    ])
  })
})
