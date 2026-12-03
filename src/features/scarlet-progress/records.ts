import { createHash } from 'node:crypto'
import { z } from 'zod'

// The records the ScarletNX workspace's runner and Tracer reader write, one JSON file each
// (tools/status-runner.sh and tools/status-tracer-levels.py there). This module checks one and says
// how it maps onto EmuReady's own model; scripts/scarlet-progress/import.ts writes it.

export const RECORD_SCHEMA = 'scarlet-progress/1'

// Ordered from worst to best: a level's index is its rank.
export const LEVELS = [
  'nothing',
  'recompiles',
  'boots',
  'menus',
  'in-game',
  'playable',
  'perfect',
] as const
export type Level = (typeof LEVELS)[number]

// EmuReady's performance scale labels (prisma/seeders/performanceScalesSeeder.ts), and Recompiles, ours, between
// Loadable and Nothing (scripts/scarlet-progress/seed-reference.ts). Great and Poor are left unused: no evidence
// the runner reads tells them from Playable and In-game.
export const LEVEL_TO_SCALE: Record<Level, string> = {
  nothing: 'Nothing',
  recompiles: 'Recompiles',
  boots: 'Loadable',
  menus: 'Intro',
  'in-game': 'Ingame',
  playable: 'Playable',
  perfect: 'Perfect',
}

export const SCALE_TO_LEVEL: Record<string, Level> = Object.fromEntries(
  Object.entries(LEVEL_TO_SCALE).map(([level, scale]) => [scale, level as Level]),
) as Record<string, Level>

const isoDate = z.string().regex(/^\d{4}-\d\d-\d\d$/, 'a date as YYYY-MM-DD')
const isoTime = z
  .string()
  .regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/, 'a UTC time as YYYY-MM-DDTHH:MM:SSZ')

const pcHardware = z
  .object({
    kind: z.literal('pc'),
    os: z.enum(['WINDOWS', 'LINUX', 'MACOS', 'FREEBSD', 'OTHER']),
    os_version: z.string().min(1).max(120),
    cpu: z.string().min(1).max(120),
    gpu: z.string().min(1).max(120).nullable(),
    ram_gb: z.number().int().min(1).max(4096),
  })
  .strict()

const handheldHardware = z
  .object({
    kind: z.literal('handheld'),
    // A named device ("Xiaomi" "Poco M3") when the runner knows it; a report gives only its SoC.
    brand: z.string().min(1).max(60).nullable(),
    model: z.string().min(1).max(80).nullable(),
    soc: z.string().min(1).max(80),
    gpu: z.string().min(1).max(120).nullable(),
    os_version: z.string().min(1).max(120),
    ram_gb: z.number().int().min(1).max(64),
  })
  .strict()

const build = z
  .object({
    commit: z.string().regex(/^[0-9a-f]{7,40}$/, 'a commit hash, 7 to 40 hex digits'),
    branch: z.string().min(1).max(120),
    date: isoDate,
  })
  .strict()

const source = z
  .object({
    origin: z.enum(['nightly', 'tracer']),
    ref: z.string().min(1).max(300),
  })
  .strict()

const common = {
  schema: z.literal(RECORD_SCHEMA),
  id: z
    .string()
    .regex(/^[a-z0-9][a-z0-9._-]{2,159}$/, 'lower-case letters, digits, dot, dash or underscore'),
  emulator: z.enum(['ScarletNX', 'xspe']),
  system: z.string().min(1).max(80),
  build,
  ran_at: isoTime,
  source,
  hardware: z.discriminatedUnion('kind', [pcHardware, handheldHardware]),
}

export const gameRecordSchema = z
  .object({
    ...common,
    kind: z.literal('game'),
    game: z
      .object({
        // An opaque key (a game tag, game-0123abcd), never a title ID: it is what dedupes the game.
        key: z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/, 'an opaque key such as game-0123abcd'),
        title: z.string().min(1).max(200),
        level: z.enum(LEVELS),
        fps_median: z.number().min(0).max(1000).nullable(),
        frames: z.number().int().min(0).nullable(),
        seconds_drawing: z.number().min(0).nullable(),
        failure: z.string().max(300).nullable(),
        evidence: z.array(z.string().min(1).max(300)).min(1).max(12),
        // Optional: records written before RecompReady have neither.
        version: z.string().min(1).max(40).nullable().optional(),
        recompile: z
          .object({
            seconds: z.number().min(0).max(86400),
            output_mb: z.number().min(0).max(1_000_000),
          })
          .strict()
          .nullable()
          .optional(),
      })
      .strict(),
  })
  .strict()

const counts = z.object({ pass: z.number().int().min(0), fail: z.number().int().min(0) }).strict()

export const suiteRecordSchema = z
  .object({
    ...common,
    kind: z.literal('amberlith'),
    amberlith: z
      .object({
        version: z.string().min(1).max(80),
        pass: z.number().int().min(0),
        fail: z.number().int().min(0),
        skipped: z.number().int().min(0),
        families: z.record(z.string().min(1).max(40), counts),
        baseline: z
          .object({
            name: z.string().min(1).max(32),
            compared: z.number().int().min(0),
            slower: z.number().int().min(0),
            faster: z.number().int().min(0),
            too_few: z.number().int().min(0),
            samples: z.number().int().min(0),
          })
          .strict()
          .nullable(),
      })
      .strict(),
  })
  .strict()

export const recordSchema = z.discriminatedUnion('kind', [gameRecordSchema, suiteRecordSchema])
export type ProgressRecord = z.infer<typeof recordSchema>
export type GameRecord = z.infer<typeof gameRecordSchema>
export type SuiteRecord = z.infer<typeof suiteRecordSchema>
export type Hardware = ProgressRecord['hardware']

export class RecordError extends Error {}

// Parses one record; an invalid one is refused with every field that is wrong and the value it holds.
export function parseRecord(value: unknown, where: string): ProgressRecord {
  const parsed = recordSchema.safeParse(value)
  if (parsed.success) return parsed.data
  const problems = parsed.error.issues.map((issue) => {
    const path = issue.path.join('.') || '(the record)'
    return `${path}: ${issue.message}`
  })
  throw new RecordError(`${where} is not a ${RECORD_SCHEMA} record: ${problems.join('; ')}`)
}

// A UUID (v5 layout) made from the record's id, so a listing imported twice is the same row.
const NAMESPACE = 'scarlet-progress:'
export function recordUuid(recordId: string): string {
  const hash = createHash('sha1')
    .update(NAMESPACE + recordId)
    .digest()
  hash[6] = (hash[6] & 0x0f) | 0x50
  hash[8] = (hash[8] & 0x3f) | 0x80
  const hex = hash.subarray(0, 16).toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

// The brand EmuReady files a CPU or GPU under, read from its name; OTHER when the name says none.
const BRANDS: [RegExp, string][] = [
  [/\b(amd|radeon|ryzen|athlon|epyc|threadripper)\b/i, 'AMD'],
  [/\b(nvidia|geforce|rtx|gtx|quadro|tesla)\b/i, 'NVIDIA'],
  [/\b(intel|core\(tm\)|xeon|celeron|pentium|arc)\b/i, 'Intel'],
  [/\b(apple|m[1-9]( pro| max| ultra)?)\b/i, 'Apple'],
  [/\b(qualcomm|snapdragon|adreno)\b/i, 'Qualcomm'],
  [/\b(mali|arm)\b/i, 'ARM'],
]
export function brandOf(name: string): string {
  for (const [re, brand] of BRANDS) if (re.test(name)) return brand
  return 'Other'
}

// The device a handheld record names: the runner's own phone by its name, a report's by its SoC.
export function handheldDevice(hw: Extract<Hardware, { kind: 'handheld' }>): {
  brand: string
  model: string
} {
  if (hw.brand && hw.model) return { brand: hw.brand, model: hw.model }
  return { brand: 'Android device', model: `with ${hw.soc}` }
}

export function hostLabel(hw: Hardware): string {
  if (hw.kind === 'pc') {
    const os = {
      WINDOWS: 'Windows',
      LINUX: 'Linux',
      MACOS: 'macOS',
      FREEBSD: 'FreeBSD',
      OTHER: 'other OS',
    }[hw.os]
    return `PC, ${os}, ${hw.gpu ?? hw.cpu}`
  }
  const device = handheldDevice(hw)
  return `${device.brand} ${device.model}`.trim()
}

// ---- the progress page's numbers ----------------------------------------------------------------

export interface LevelPoint {
  gameId: string
  hostKind: 'pc' | 'handheld'
  level: Level
  buildDate: string // YYYY-MM-DD
}

// Counts per build date: each game's level as of that date is the best level any record proves on the
// newest build date seen for it up to then, so a regression on a newer build shows as a drop.
export function levelCountsByDate(
  points: LevelPoint[],
): { date: string; counts: Record<Level, number>; games: number }[] {
  const dates = [...new Set(points.map((p) => p.buildDate))].sort()
  const byGame = new Map<string, LevelPoint[]>()
  for (const p of points) {
    const key = `${p.hostKind}\u0000${p.gameId}`
    const list = byGame.get(key) ?? []
    list.push(p)
    byGame.set(key, list)
  }
  return dates.map((date) => {
    const counts = Object.fromEntries(LEVELS.map((l) => [l, 0])) as Record<Level, number>
    let games = 0
    for (const list of byGame.values()) {
      const seen = list.filter((p) => p.buildDate <= date)
      if (seen.length === 0) continue
      const newest = seen.reduce((a, p) => (p.buildDate > a ? p.buildDate : a), seen[0].buildDate)
      const best = seen
        .filter((p) => p.buildDate === newest)
        .reduce((a, p) => Math.max(a, LEVELS.indexOf(p.level)), 0)
      counts[LEVELS[best]] += 1
      games += 1
    }
    return { date, counts, games }
  })
}

export function passRate(passed: number, failed: number): number | null {
  const run = passed + failed
  if (run === 0) return null
  return (passed / run) * 100
}

// Charts take only the builds a project ships: main and the nightlies, and main with the open PRs it needs
// to run a suite at all, named ("main+#35"). A branch's report is still a listing, but no point of the
// project's progress.
export function isProgressBranch(branch: string): boolean {
  return /^main(\+#\d+)*$/.test(branch) || /^nightly-\d{4}-\d\d-\d\d/.test(branch)
}
