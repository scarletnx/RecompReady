import { describe, expect, it } from 'vitest'
import { buildSections, type ReportRow, type SuiteRow } from './progress'

const report = (over: Partial<ReportRow> & { fields?: Record<string, unknown> }): ReportRow => ({
  listingId: 'l1',
  hostKind: 'pc',
  emulator: 'ScarletNX',
  systemId: 'sw',
  systemName: 'Switch',
  gameId: 'g1',
  gameTitle: 'Game One',
  scaleLabel: 'Ingame',
  hostLabel: 'Linux, GPU',
  ...over,
  fields: {
    build: 'abcdef1',
    branch: 'main',
    build_date: '2026-12-01',
    origin: 'tracer',
    source: 'r',
    ...over.fields,
  },
})

const suite = (over: Partial<SuiteRow>): SuiteRow => ({
  id: 's1',
  emulator: 'xspe',
  systemId: 'ps3',
  systemName: 'PS3',
  hostLabel: 'PC, Linux, AMD Ryzen 5 7500F',
  suiteBuild: '1.2.0',
  buildCommit: 'be1c335',
  buildBranch: 'main+#35',
  buildDate: '2026-12-02',
  passed: 833,
  failed: 7,
  skipped: 0,
  details: { families: {}, baseline: null },
  source: 'runs 1-5',
  ...over,
})

describe('buildSections', () => {
  const sections = buildSections(
    [
      report({}),
      report({ listingId: 'l2', gameId: 'g2', gameTitle: 'Game Two', scaleLabel: 'Perfect' }),
      report({
        listingId: 'l3',
        gameId: 'g3',
        gameTitle: 'Branch Game',
        fields: { branch: 'feat/x' },
      }),
      report({
        listingId: 'l4',
        gameId: 'g4',
        gameTitle: 'Nightly Game',
        scaleLabel: 'Playable',
        fields: { origin: 'nightly', fps: 31.5, build_date: '2026-12-02' },
      }),
      report({ listingId: 'l5', hostKind: 'handheld', scaleLabel: 'Nothing' }),
      report({
        listingId: 'l6',
        emulator: 'OtherRecomp',
        gameId: 'g9',
        gameTitle: 'Other Game',
        scaleLabel: 'Recompiles',
      }),
    ],
    [suite({}), suite({ id: 's2', buildBranch: 'feat/y', buildDate: '2026-12-03' })],
  )

  const named = (name: string) => sections.find((s) => s.systemName === name)!
  const project = (system: string, emulator: string) =>
    named(system).projects.find((p) => p.emulator === emulator)!

  it('makes one section per platform, by name', () => {
    expect(sections.map((s) => s.systemName)).toEqual(['PS3', 'Switch'])
  })

  it("charts main's reports, lists a branch's without charting it", () => {
    const sw = named('Switch')
    const pc = project('Switch', 'ScarletNX').hosts.find((h) => h.hostKind === 'pc')!
    expect(pc.levels.map((l) => l.date)).toEqual(['2026-12-01', '2026-12-02'])
    expect(pc.levels[0].games).toBe(2)
    expect(pc.levels[1].games).toBe(3)
    expect(pc.levels[1].counts.playable).toBe(1)
    const branch = sw.evidence.find((e) => e.game === 'Branch Game')!
    expect(branch.charted).toBe(false)
    expect(sw.evidence).toHaveLength(6)
  })

  it('gives each project on a platform a block of its own, by name', () => {
    expect(named('Switch').projects.map((p) => p.emulator)).toEqual(['OtherRecomp', 'ScarletNX'])
    const other = project('Switch', 'OtherRecomp').hosts.find((h) => h.hostKind === 'pc')!
    expect(other.levels[0].counts.recompiles).toBe(1)
    expect(other.levels[0].games).toBe(1)
  })

  it('keeps phones apart from PCs', () => {
    const phone = project('Switch', 'ScarletNX').hosts.find((h) => h.hostKind === 'handheld')!
    expect(phone.levels[0].counts.nothing).toBe(1)
  })

  it('takes fps from the nightly runs only', () => {
    const pc = project('Switch', 'ScarletNX').hosts.find((h) => h.hostKind === 'pc')!
    expect(pc.fps).toHaveLength(1)
    expect(pc.fps[0].points).toEqual([{ x: '2026-12-02', y: 31.5, label: '2026-12-02 abcdef1' }])
  })

  it("plots main's suite runs as a pass rate and leaves a branch's out", () => {
    const ps3 = project('PS3', 'xspe')
    expect(ps3.suites.rows).toHaveLength(1)
    expect(ps3.suites.rows[0].rate).toBeCloseTo(99.1667, 3)
    expect(ps3.suites.series[0].points[0].y).toBe(99.17)
  })
})
