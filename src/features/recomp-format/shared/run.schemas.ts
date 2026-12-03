import { z } from 'zod/v4'

// recomp-run/1: one run of a recompilation project's build on one machine, a test suite's or a game's, in a file of
// its own; recomp-runs-index/1: the list of a project's runs that RecompReady collects. The specification is
// docs/format/README.md; the JSON Schemas beside it are made from these (pnpm recomp:schema).

export const RUN_FORMAT = 'recomp-run/1'
export const INDEX_FORMAT = 'recomp-runs-index/1'

// The limits a file is held to, so that one run stays a page's worth of data
export const MOST_CASES = 20000
export const MOST_POINTS = 100000
export const MOST_RUNS = 100000

const slug = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9-]{1,63}$/,
    'lower-case letters, digits and dashes, 2 to 64, as a project slug',
  )
const runId = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9._-]{0,127}$/,
    'lower-case letters, digits, dot, dash or underscore, 1 to 128',
  )
const commit = z.string().regex(/^[0-9a-f]{7,64}$/, 'a commit hash, 7 to 64 lower-case hex digits')
const utc = z
  .string()
  .regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/, 'a UTC time as YYYY-MM-DDTHH:MM:SSZ')
const day = z.string().regex(/^\d{4}-\d\d-\d\d$/, 'a day as YYYY-MM-DD')
const web = z
  .string()
  .regex(/^https?:\/\/[^\s]+$/, 'an http:// or https:// address')
  .max(2000)
const text = (most: number) => z.string().min(1).max(most)
const series = z.array(z.number().min(0)).max(MOST_POINTS)

// What was built: main at a commit, a pull request's head, a nightly or a release
const shared = {
  commit: commit.describe('the commit that was built'),
  committed: day.optional().describe("that commit's day"),
  branch: text(120).optional().describe('the branch the build reports'),
  repo: web.optional().describe("the project's repository, to link its commits and pull requests"),
}
export const buildSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('main'), ...shared }).strict(),
  z
    .object({
      kind: z.literal('pr'),
      pr: z.number().int().min(1).describe("the pull request's number"),
      base: commit
        .optional()
        .describe('the main commit its head was merged onto for the build, when it was'),
      ...shared,
    })
    .strict(),
  z
    .object({ kind: z.literal('nightly'), tag: text(120).describe("the nightly's tag"), ...shared })
    .strict(),
  z
    .object({ kind: z.literal('release'), tag: text(120).describe("the release's tag"), ...shared })
    .strict(),
])

export const machineSchema = z
  .object({
    key: z
      .string()
      .regex(/^[A-Za-z0-9._-]{1,64}$/, 'letters, digits, dot, dash or underscore, 1 to 64')
      .optional()
      .describe('a name the project gives the machine, the same in each of its runs'),
    kind: z.enum(['pc', 'handheld', 'console']),
    os: z.enum(['linux', 'windows', 'macos', 'freebsd', 'android', 'ios', 'other']),
    os_version: text(120).optional(),
    cpu: text(120),
    threads: z.number().int().min(1).max(4096).optional(),
    ram_gb: z.number().min(0.5).max(65536).optional(),
    gpu: text(120).optional(),
    driver: text(60).optional().describe('the GPU driver, as radv, nvidia or turnip'),
    driver_version: text(60).optional(),
  })
  .strict()

export const caseSchema = z
  .object({
    suite: text(80),
    name: text(300),
    result: z.enum(['pass', 'fail', 'skip', 'crash']),
    ms: z.number().min(0).nullable().optional().describe('its time, for a timed case'),
  })
  .strict()

const suiteSchema = z
  .object({
    name: slug.describe('the suite, as amberlith'),
    version: text(80),
    mode: text(200).optional().describe('the words it ran with'),
    cases: z.array(caseSchema).min(1).max(MOST_CASES),
  })
  .strict()

const gameSchema = z
  .object({
    key: z
      .string()
      .regex(
        /^(?![0-9a-f]{16}$)[a-z0-9][a-z0-9-]{2,63}$/,
        'an opaque key such as game-0123abcd, never a title ID',
      )
      .describe('an opaque key, never a title ID'),
    title: text(200).optional(),
    version: text(40).optional(),
    platform: text(40).optional().describe('the console it is of'),
    frames: z
      .object({
        window_s: z.number().positive().describe('the seconds each fps value covers'),
        fps: series,
        frame_ms_p50: z.number().min(0).optional(),
        frame_ms_p99: z.number().min(0).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()

export const cpuSchema = z
  .object({
    interval_s: z.number().positive().describe('the seconds between two samples'),
    process_pct: series.describe("the process's CPU, 100 for one core busy"),
    threads: z.record(text(64), series).optional().describe("each thread's, by its name"),
  })
  .strict()

const common = {
  format: z.literal(RUN_FORMAT),
  id: runId.describe("the run's id, unique in its project"),
  project: slug,
  build: buildSchema,
  machine: machineSchema,
  ran_at: utc,
  seconds: z.number().min(0).max(604800).optional().describe('how long it ran, when its log says'),
  round: z.number().int().min(1).optional().describe('the round of a run done more than once'),
  outcome: z.enum(['finished', 'crashed', 'timeout', 'stopped']),
  failure: text(300).optional(),
  cpu: cpuSchema.optional(),
  memory: z.object({ interval_s: z.number().positive(), rss_mib: series }).strict().optional(),
  source: z.object({ url: web.optional(), log: web.optional() }).strict().optional(),
}

export const runSchema = z.discriminatedUnion('kind', [
  z.object({ ...common, kind: z.literal('suite'), suite: suiteSchema }).strict(),
  z.object({ ...common, kind: z.literal('game'), game: gameSchema }).strict(),
])
export type RecompRun = z.infer<typeof runSchema>

export const indexSchema = z
  .object({
    format: z.literal(INDEX_FORMAT),
    project: slug,
    runs: z
      .array(
        z
          .object({
            id: runId,
            url: web.describe("the run's file"),
            sha256: z.string().regex(/^[0-9a-f]{64}$/, '64 lower-case hex digits'),
            sent: utc,
          })
          .strict(),
      )
      .max(MOST_RUNS),
  })
  .strict()
export type RecompRunsIndex = z.infer<typeof indexSchema>

// What JSON Schema does not say: each series of cpu as long as process_pct, each id once in an index
export function seriesProblems(run: RecompRun): string[] {
  const problems: string[] = []
  const cpu = run.cpu
  if (cpu?.threads) {
    for (const [name, values] of Object.entries(cpu.threads)) {
      if (values.length !== cpu.process_pct.length)
        problems.push(
          `cpu.threads.${name}: ${values.length} samples, and process_pct has ${cpu.process_pct.length}`,
        )
    }
  }
  return problems
}
export function indexProblems(index: RecompRunsIndex): string[] {
  const seen = new Set<string>()
  const problems: string[] = []
  index.runs.forEach((run, at) => {
    if (seen.has(run.id)) problems.push(`runs.${at}.id: ${run.id} is listed before`)
    seen.add(run.id)
  })
  return problems
}

export type Checked =
  | { ok: true; format: typeof RUN_FORMAT; run: RecompRun }
  | { ok: true; format: typeof INDEX_FORMAT; index: RecompRunsIndex }
  | { ok: false; problems: string[] }

// A file's JSON checked whole, by its format: every problem with the value it holds, or the run or index
export function checkFile(value: unknown): Checked {
  const format = (value as { format?: unknown } | null)?.format
  if (format !== RUN_FORMAT && format !== INDEX_FORMAT)
    return {
      ok: false,
      problems: [`format: ${JSON.stringify(format)}, not "${RUN_FORMAT}" nor "${INDEX_FORMAT}"`],
    }
  const parsed = format === RUN_FORMAT ? runSchema.safeParse(value) : indexSchema.safeParse(value)
  if (!parsed.success)
    return {
      ok: false,
      problems: parsed.error.issues.map((issue) => {
        const path = issue.path.join('.') || '(the file)'
        let held: unknown = value
        for (const key of issue.path)
          held = (held as Record<PropertyKey, unknown> | undefined)?.[key]
        const shown = held === undefined ? 'nothing' : JSON.stringify(held)
        return `${path}: ${issue.message} (it holds ${shown && shown.length > 80 ? `${shown.slice(0, 77)}...` : shown})`
      }),
    }
  if (format === RUN_FORMAT) {
    const run = parsed.data as RecompRun
    const problems = seriesProblems(run)
    return problems.length ? { ok: false, problems } : { ok: true, format, run }
  }
  const index = parsed.data as RecompRunsIndex
  const problems = indexProblems(index)
  return problems.length ? { ok: false, problems } : { ok: true, format, index }
}

// The JSON Schemas of docs/format, as pnpm recomp:schema writes them
export function jsonSchemas(): Record<string, unknown> {
  const of = (schema: z.ZodType, id: string, title: string) => ({
    ...z.toJSONSchema(schema, { target: 'draft-2020-12' }),
    $id: `https://recompready.scarletnx.dev/format/${id}`,
    title,
  })
  return {
    'recomp-run-1.schema.json': of(runSchema, 'recomp-run-1.schema.json', RUN_FORMAT),
    'recomp-runs-index-1.schema.json': of(
      indexSchema,
      'recomp-runs-index-1.schema.json',
      INDEX_FORMAT,
    ),
  }
}
