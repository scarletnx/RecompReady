import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkFile, jsonSchemas, MOST_CASES } from './run.schemas'

const FORMAT = join(process.cwd(), 'docs', 'format')
const example = (name: string) => JSON.parse(readFileSync(join(FORMAT, 'examples', name), 'utf8'))
const problems = (value: unknown) => {
  const checked = checkFile(value)
  return checked.ok ? [] : checked.problems
}

describe('the open run format', () => {
  it('takes each example of docs/format', () => {
    const suite = checkFile(example('amberlith-run.json'))
    expect(suite.ok && suite.format === 'recomp-run/1' && suite.run.kind === 'suite').toBe(true)
    const game = checkFile(example('game-run.json'))
    expect(game.ok && game.format === 'recomp-run/1' && game.run.kind === 'game').toBe(true)
    const index = checkFile(example('index.json'))
    expect(index.ok && index.format === 'recomp-runs-index/1' && index.index.runs.length).toBe(2)
  })

  it('has its JSON Schemas as pnpm recomp:schema writes them', () => {
    for (const [name, schema] of Object.entries(jsonSchemas()))
      expect(JSON.parse(readFileSync(join(FORMAT, name), 'utf8'))).toEqual(schema)
  })

  it('names each problem with the value the file holds', () => {
    const run = example('amberlith-run.json')
    run.suite.cases[0].result = 'passed'
    expect(problems(run)).toEqual([
      'suite.cases.0.result: Invalid option: expected one of "pass"|"fail"|"skip"|"crash" (it holds "passed")',
    ])
    expect(problems({ format: 'recomp-run/2' })).toEqual([
      'format: "recomp-run/2", not "recomp-run/1" nor "recomp-runs-index/1"',
    ])
  })

  it('refuses a build, a subject or a key it does not know', () => {
    const pr = example('amberlith-run.json')
    delete pr.build.pr
    expect(problems(pr)[0]).toMatch(/^build\.pr: .*\(it holds nothing\)$/)
    const nightly = example('game-run.json')
    nightly.build = { kind: 'nightly', commit: 'abc1234' }
    expect(problems(nightly)[0]).toMatch(/^build\.tag: /)
    const extra = example('game-run.json')
    extra.notes = 'a word'
    expect(problems(extra)[0]).toMatch(/notes/)
    const asSuite = example('game-run.json')
    asSuite.kind = 'suite'
    expect(problems(asSuite)[0]).toMatch(/^suite: /)
    const noCases = example('amberlith-run.json')
    noCases.suite.cases = []
    expect(problems(noCases)[0]).toMatch(/^suite\.cases: /)
    const many = example('amberlith-run.json')
    many.suite.cases = Array(MOST_CASES + 1).fill(many.suite.cases[0])
    expect(problems(many)[0]).toMatch(/^suite\.cases: /)
  })

  it('takes every build kind, and a pull request merged onto main', () => {
    const run = example('game-run.json')
    for (const build of [
      { kind: 'main', commit: 'abc1234' },
      { kind: 'pr', pr: 3197, commit: 'abc1234', base: 'def5678' },
      { kind: 'nightly', tag: 'nightly-2026-12-03-abc1234', commit: 'abc1234' },
      { kind: 'release', tag: 'v1.2.0', commit: 'abc1234' },
    ])
      expect(problems({ ...run, build })).toEqual([])
  })

  it('takes a run that does not say how long it ran', () => {
    const run = example('game-run.json')
    delete run.seconds
    expect(problems(run)).toEqual([])
  })

  it('never takes a title ID for a game', () => {
    const run = example('game-run.json')
    run.game.key = '0100aaaabbbb0000'
    expect(problems(run)[0]).toMatch(
      /^game\.key: an opaque key such as game-0123abcd, never a title ID/,
    )
  })

  it('checks what JSON Schema does not say', () => {
    const run = example('amberlith-run.json')
    run.cpu.threads.main.pop()
    expect(problems(run)).toEqual(['cpu.threads.main: 3 samples, and process_pct has 4'])
    const index = example('index.json')
    index.runs[1].id = index.runs[0].id
    expect(problems(index)).toEqual(['runs.1.id: tracer-412 is listed before'])
  })
})
