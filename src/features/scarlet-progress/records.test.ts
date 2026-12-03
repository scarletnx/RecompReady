import { describe, expect, it } from 'vitest'
import {
  brandOf,
  handheldDevice,
  hostLabel,
  isProgressBranch,
  LEVEL_TO_SCALE,
  LEVELS,
  levelCountsByDate,
  parseRecord,
  passRate,
  RecordError,
  recordUuid,
  SCALE_TO_LEVEL,
} from './records'

const game = {
  schema: 'scarlet-progress/1',
  id: 'tracer-205',
  kind: 'game',
  emulator: 'ScarletNX',
  system: 'Switch',
  build: { commit: '6923764', branch: 'nightly-2026-12-01', date: '2026-12-01' },
  ran_at: '2026-12-01T12:35:34Z',
  source: { origin: 'tracer', ref: 'Tracer report 205' },
  hardware: {
    kind: 'handheld',
    brand: null,
    model: null,
    soc: 'SM8150',
    gpu: 'Turnip Adreno (TM) 640',
    os_version: 'Android 13',
    ram_gb: 5,
  },
  game: {
    key: 'game-0123abcd',
    title: 'A game',
    level: 'menus',
    fps_median: 20.0,
    frames: 1470,
    seconds_drawing: 60,
    failure: 'fatal vulkan: could not complete ownership readback',
    evidence: ['drew 1470 frames over 60 s'],
  },
}

const suite = {
  schema: 'scarlet-progress/1',
  id: 'nightly-2026-12-02-scarletnx-amberlith-30b00b0',
  kind: 'amberlith',
  emulator: 'ScarletNX',
  system: 'Switch',
  build: { commit: '30b00b0', branch: 'main', date: '2026-12-02' },
  ran_at: '2026-12-02T23:00:00Z',
  source: { origin: 'nightly', ref: 'status-pages/2026-12-02/scarletnx-amberlith' },
  hardware: {
    kind: 'pc',
    os: 'LINUX',
    os_version: 'Gentoo Linux',
    cpu: 'AMD Ryzen 5 7500F',
    gpu: 'AMD Radeon RX 6700 XT',
    ram_gb: 30,
  },
  amberlith: {
    version: '1.2.0-d34caaf',
    pass: 860,
    fail: 8,
    skipped: 4,
    families: { cpu: { pass: 400, fail: 2 }, gpu: { pass: 460, fail: 6 } },
    baseline: { name: 'scarletnx', compared: 300, slower: 1, faster: 2, too_few: 10, samples: 3 },
  },
}

describe('parseRecord', () => {
  it('takes a game record and a suite record', () => {
    expect(parseRecord(game, 'g.json').kind).toBe('game')
    expect(parseRecord(suite, 's.json').kind).toBe('amberlith')
  })

  it('refuses an unknown field, naming it', () => {
    expect(() => parseRecord({ ...game, extra: 1 }, 'g.json')).toThrow(
      /Unrecognized key\(s\) in object: 'extra'/,
    )
  })

  it('refuses a level outside the six, naming the field and the file', () => {
    const bad = { ...game, game: { ...game.game, level: 'great' } }
    expect(() => parseRecord(bad, 'bad.json')).toThrow(RecordError)
    expect(() => parseRecord(bad, 'bad.json')).toThrow(/bad\.json .*game\.level/)
  })

  it('refuses a title ID where the opaque key goes', () => {
    const bad = { ...game, game: { ...game.game, key: '0100000011D90000' } }
    expect(() => parseRecord(bad, 'bad.json')).toThrow(/game\.key: an opaque key/)
  })

  it('refuses another schema version', () => {
    expect(() => parseRecord({ ...game, schema: 'scarlet-progress/2' }, 'v2.json')).toThrow(
      /schema/,
    )
  })
})

describe('RecompReady fields', () => {
  it('takes a game version and a recompile, and a record written before them still reads', () => {
    const now = {
      ...game,
      game: {
        ...game.game,
        level: 'recompiles',
        version: '1.0.0',
        recompile: { seconds: 312, output_mb: 41.5 },
      },
    }
    const parsed = parseRecord(now, 'now.json')
    if (parsed.kind !== 'game') throw new Error('game expected')
    expect(parsed.game.recompile).toEqual({ seconds: 312, output_mb: 41.5 })
    expect(LEVEL_TO_SCALE[parsed.game.level]).toBe('Recompiles')
    const old = parseRecord(game, 'old.json')
    if (old.kind !== 'game') throw new Error('game expected')
    expect(old.game.version).toBeUndefined()
  })

  it('refuses a recompile with a field it does not know', () => {
    const bad = { ...game, game: { ...game.game, recompile: { seconds: 1, output_mb: 1, ram: 2 } } }
    expect(() => parseRecord(bad, 'bad.json')).toThrow(/game\.recompile/)
  })
})

describe('recordUuid', () => {
  it('is stable and a v5-shaped UUID', () => {
    const a = recordUuid('tracer-205')
    expect(a).toBe(recordUuid('tracer-205'))
    expect(a).not.toBe(recordUuid('tracer-206'))
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

describe('levels', () => {
  it('maps each level to a scale label and back', () => {
    for (const level of LEVELS) expect(SCALE_TO_LEVEL[LEVEL_TO_SCALE[level]]).toBe(level)
  })
})

describe('hardware', () => {
  it('reads brands from the names reports carry', () => {
    expect(brandOf('13th Gen Intel(R) Core(TM) i3-13100F')).toBe('Intel')
    expect(brandOf('AMD Radeon RX 6700 XT')).toBe('AMD')
    expect(brandOf('NVIDIA GeForce RTX 4090')).toBe('NVIDIA')
    expect(brandOf('Turnip Adreno (TM) 640')).toBe('Qualcomm')
    expect(brandOf('Mali-G76 MC4')).toBe('ARM')
    expect(brandOf('llvmpipe (LLVM 23.1.6, 256 bits)')).toBe('Other')
  })

  it('names a report phone by its SoC and our phone by its name', () => {
    const parsed = parseRecord(game, 'g.json')
    if (parsed.hardware.kind !== 'handheld') throw new Error('handheld expected')
    expect(handheldDevice(parsed.hardware)).toEqual({
      brand: 'Android device',
      model: 'with SM8150',
    })
    expect(handheldDevice({ ...parsed.hardware, brand: 'Xiaomi', model: 'Poco M3' })).toEqual({
      brand: 'Xiaomi',
      model: 'Poco M3',
    })
    expect(hostLabel(parseRecord(suite, 's.json').hardware)).toBe(
      'PC, Linux, AMD Radeon RX 6700 XT',
    )
  })
})

describe('levelCountsByDate', () => {
  it("counts each game once per date, at its newest build's best level", () => {
    const rows = levelCountsByDate([
      { gameId: 'a', hostKind: 'pc', level: 'boots', buildDate: '2026-11-01' },
      { gameId: 'a', hostKind: 'pc', level: 'in-game', buildDate: '2026-11-05' },
      { gameId: 'a', hostKind: 'pc', level: 'menus', buildDate: '2026-11-05' },
      { gameId: 'b', hostKind: 'pc', level: 'playable', buildDate: '2026-11-05' },
      // a regression on a newer build counts as the newer level
      { gameId: 'b', hostKind: 'pc', level: 'menus', buildDate: '2026-11-09' },
    ])
    expect(rows.map((r) => r.date)).toEqual(['2026-11-01', '2026-11-05', '2026-11-09'])
    expect(rows[0].counts.boots).toBe(1)
    expect(rows[0].games).toBe(1)
    expect(rows[1].counts['in-game']).toBe(1)
    expect(rows[1].counts.playable).toBe(1)
    expect(rows[1].counts.menus).toBe(0)
    expect(rows[2].counts.menus).toBe(1)
    expect(rows[2].counts['in-game']).toBe(1)
    expect(rows[2].games).toBe(2)
  })

  it('keeps a game on PC apart from the same game on a handheld', () => {
    const rows = levelCountsByDate([
      { gameId: 'a', hostKind: 'pc', level: 'perfect', buildDate: '2026-11-01' },
      { gameId: 'a', hostKind: 'handheld', level: 'nothing', buildDate: '2026-11-01' },
    ])
    expect(rows[0].games).toBe(2)
  })
})

describe('passRate and branches', () => {
  it('is a percent of the cases that ran, none when none ran', () => {
    expect(passRate(860, 8)).toBeCloseTo(99.078, 2)
    expect(passRate(0, 0)).toBeNull()
  })

  it('charts main and the nightlies only', () => {
    expect(isProgressBranch('main')).toBe(true)
    expect(isProgressBranch('main+#35')).toBe(true)
    expect(isProgressBranch('main+x')).toBe(false)
    expect(isProgressBranch('nightly-2026-12-01')).toBe(true)
    expect(isProgressBranch('codex/nvn-draw-main')).toBe(false)
    expect(isProgressBranch('detached')).toBe(false)
  })
})
