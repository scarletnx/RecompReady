import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { planRuns, takeRun } from './collect'
import type { RecompRunsIndex } from '../shared/run.schemas'

vi.mock('@/server/db', () => ({ prisma: {} }))

const examples = join(process.cwd(), 'docs', 'format', 'examples')
const bytesOf = (name: string) => readFileSync(join(examples, name))
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex')
const entry = (id: string, url: string, b: Buffer) => ({
  id,
  url,
  sha256: sha(b),
  sent: '2026-12-03T22:00:00Z',
})

describe('the runs taken from a folder', () => {
  it('takes each run not kept yet, and one whose file changed', () => {
    const index: RecompRunsIndex = JSON.parse(bytesOf('index.json').toString())
    const [a, b] = index.runs
    expect(planRuns(index, new Map()).map((e) => e.id)).toEqual([a.id, b.id])
    expect(planRuns(index, new Map([[a.id, a.sha256]])).map((e) => e.id)).toEqual([b.id])
    expect(
      planRuns(
        index,
        new Map([
          [a.id, 'f'.repeat(64)],
          [b.id, b.sha256],
        ]),
      ).map((e) => e.id),
    ).toEqual([a.id])
  })

  it('takes a run that holds, gzipped too', () => {
    const run = bytesOf('amberlith-run.json')
    const taken = takeRun(run, entry('tracer-412', 'https://x/tracer-412.json', run), 'scarletnx')
    expect(taken.ok && taken.run.id).toBe('tracer-412')
    const gz = gzipSync(run)
    expect(
      takeRun(gz, entry('tracer-412', 'https://x/tracer-412.json.gz', gz), 'scarletnx').ok,
    ).toBe(true)
  })

  it('leaves out each run that does not hold, saying why with the values', () => {
    const run = bytesOf('amberlith-run.json')
    const wrongSha = { ...entry('tracer-412', 'https://x/a.json', run), sha256: '0'.repeat(64) }
    expect(takeRun(run, wrongSha, 'scarletnx')).toEqual({
      ok: false,
      problems: [`its SHA-256 is ${sha(run)}, and the index says ${'0'.repeat(64)}`],
    })
    expect(takeRun(run, entry('tracer-412', 'https://x/a.json', run), 'n64recomp')).toEqual({
      ok: false,
      problems: ["project: scarletnx, and the index's is n64recomp"],
    })
    expect(takeRun(run, entry('tracer-9', 'https://x/a.json', run), 'scarletnx')).toEqual({
      ok: false,
      problems: ['id: tracer-412, and the index lists it as tracer-9'],
    })
    const index = bytesOf('index.json')
    expect(takeRun(index, entry('tracer-412', 'https://x/a.json', index), 'scarletnx')).toEqual({
      ok: false,
      problems: ['it is a recomp-runs-index/1, not a recomp-run/1'],
    })
    const junk = Buffer.from('{not json')
    const left = takeRun(junk, entry('tracer-412', 'https://x/a.json', junk), 'scarletnx')
    expect(!left.ok && left.problems[0]).toMatch(/^not read as JSON: /)
  })
})
