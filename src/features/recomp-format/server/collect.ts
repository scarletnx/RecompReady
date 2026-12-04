import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { prisma } from '@/server/db'
import { machineKeyOf } from '../shared/compare'
import { checkFile, type RecompRun, type RecompRunsIndex } from '../shared/run.schemas'

// The runs projects publish in the open format (docs/format/README.md), taken from a folder the host fills:
// <dir>/<project>/index.json, the project's recomp-runs-index/1, and beside it each run's file under the last
// part of its address. The host downloads them (scripts/recomp-format/fetch.sh); this reads, checks and keeps.

export type Taken = { ok: true; run: RecompRun } | { ok: false; problems: string[] }

// The entries of an index to take: each run not kept yet, or whose SHA-256 changed
export function planRuns(
  index: RecompRunsIndex,
  kept: Map<string, string>,
): RecompRunsIndex['runs'] {
  return index.runs.filter((entry) => kept.get(entry.id) !== entry.sha256)
}

// A run's file as served (gzipped when its address ends in .gz), held to its index entry and its project
export function takeRun(
  bytes: Buffer,
  entry: RecompRunsIndex['runs'][number],
  project: string,
): Taken {
  const sha = createHash('sha256').update(bytes).digest('hex')
  if (sha !== entry.sha256)
    return { ok: false, problems: [`its SHA-256 is ${sha}, and the index says ${entry.sha256}`] }
  let value: unknown
  try {
    value = JSON.parse((entry.url.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8'))
  } catch (error) {
    return { ok: false, problems: [`not read as JSON: ${(error as Error).message}`] }
  }
  const checked = checkFile(value)
  if (!checked.ok) return { ok: false, problems: checked.problems }
  if (checked.format !== 'recomp-run/1')
    return { ok: false, problems: [`it is a ${checked.format}, not a recomp-run/1`] }
  if (checked.run.project !== project)
    return {
      ok: false,
      problems: [`project: ${checked.run.project}, and the index's is ${project}`],
    }
  if (checked.run.id !== entry.id)
    return { ok: false, problems: [`id: ${checked.run.id}, and the index lists it as ${entry.id}`] }
  return { ok: true, run: checked.run }
}

const fileOf = (url: string) => url.slice(url.lastIndexOf('/') + 1)

export interface Round {
  project: string
  taken: number
  left: { id: string; problems: string[] }[]
  error: string | null
}

// One project's folder read: each new or changed run kept, each that does not hold left out with why
export async function collectProject(folder: string, project: string): Promise<Round> {
  const round: Round = { project, taken: 0, left: [], error: null }
  const source = await prisma.runSource.findUnique({ where: { project } })
  if (!source) {
    round.error = `no run source for ${project}: add it with pnpm recomp:source --add ${project} EMULATOR INDEX_URL`
    return round
  }
  let index: RecompRunsIndex | null = null
  try {
    const checked = checkFile(JSON.parse(readFileSync(join(folder, 'index.json'), 'utf8')))
    if (!checked.ok) round.error = `its index does not hold: ${checked.problems.join('; ')}`
    else if (checked.format !== 'recomp-runs-index/1')
      round.error = `its index.json is a ${checked.format}`
    else if (checked.index.project !== project)
      round.error = `its index is ${checked.index.project}'s, in the folder of ${project}`
    else index = checked.index
  } catch (error) {
    round.error = `its index could not be read: ${(error as Error).message}`
  }
  if (index) {
    const kept = await prisma.testRun.findMany({
      where: { sourceId: source.id },
      select: { runId: true, sha256: true },
    })
    for (const entry of planRuns(index, new Map(kept.map((k) => [k.runId, k.sha256])))) {
      const path = join(folder, fileOf(entry.url))
      if (!existsSync(path)) {
        round.left.push({
          id: entry.id,
          problems: [`its file ${fileOf(entry.url)} is not in the folder yet`],
        })
        continue
      }
      const taken = takeRun(readFileSync(path), entry, project)
      if (!taken.ok) {
        round.left.push({ id: entry.id, problems: taken.problems })
        continue
      }
      const run = taken.run
      const fields = {
        sha256: entry.sha256,
        buildKind: run.build.kind,
        pr: run.build.kind === 'pr' ? run.build.pr : null,
        commit: run.build.commit,
        ranAt: new Date(run.ran_at),
        kind: run.kind,
        subjectKey:
          run.kind === 'suite'
            ? `suite:${run.suite.name}:${run.suite.version}:${run.suite.mode ?? ''}`
            : `game:${run.game.key}`,
        machineKey: machineKeyOf(run.machine),
        data: run as object,
        fetchedAt: new Date(),
      }
      await prisma.testRun.upsert({
        where: { sourceId_runId: { sourceId: source.id, runId: run.id } },
        create: { sourceId: source.id, runId: run.id, ...fields },
        update: fields,
      })
      round.taken += 1
    }
  }
  await prisma.runSource.update({
    where: { id: source.id },
    data: { readAt: new Date(), error: round.error },
  })
  return round
}

// Every project's folder of dir, one round; each round said in the log
export async function collectDir(dir: string, log: (line: string) => void): Promise<Round[]> {
  const rounds: Round[] = []
  const projects = existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory())
    : []
  if (!projects.length) log(`runs: ${dir} holds no project's folder`)
  for (const entry of projects) {
    const round = await collectProject(join(dir, entry.name), entry.name)
    rounds.push(round)
    if (round.error) log(`runs: ${round.project}: ${round.error}`)
    log(`runs: ${round.project}: ${round.taken} run(s) taken, ${round.left.length} left out`)
    for (const left of round.left)
      log(`runs: ${round.project}: ${left.id} left out: ${left.problems.join('; ')}`)
  }
  return rounds
}
