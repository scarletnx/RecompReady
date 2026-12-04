import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GroupBlock } from './PrRuns'
import { comparePr, rowOf } from '../shared/compare'
import { runSchema } from '../shared/run.schemas'

const example = runSchema.parse(
  JSON.parse(
    readFileSync(join(process.cwd(), 'docs', 'format', 'examples', 'amberlith-run.json'), 'utf8'),
  ),
)
const run = (id: string, kind: 'main' | 'pr', ranAt: string, scale: number) => {
  if (example.kind !== 'suite') throw new Error('the example is a suite')
  return rowOf({
    ...example,
    id,
    ran_at: ranAt,
    build: kind === 'pr' ? example.build : { kind: 'main', commit: 'aaaaaaa' },
    suite: {
      ...example.suite,
      cases: example.suite.cases.map((c) =>
        typeof c.ms === 'number' ? { ...c, ms: c.ms * scale } : c,
      ),
    },
  })
}

describe("a machine's runs of a suite", () => {
  const [group] = comparePr(
    [run('p1', 'pr', '2026-12-03T22:00:00Z', 1), run('p2', 'pr', '2026-12-03T22:30:00Z', 1.01)],
    [run('m1', 'main', '2026-12-03T21:00:00Z', 1), run('m2', 'main', '2026-12-03T21:30:00Z', 1.02)],
  )

  it('counts the timed cases in words a reader can read', () => {
    render(<GroupBlock group={group} pr={3197} />)
    expect(
      screen.getByText(
        /^timed cases: 0 faster, 0 slower, 3 the same within the noise, 0 not judged as a side/,
      ),
    ).toBeTruthy()
  })

  it('draws the results, every timed case, the picked case and the samples', () => {
    render(<GroupBlock group={group} pr={3197} />)
    expect(screen.getByText("Each run's cases by result (more pass is better)")).toBeTruthy()
    expect(screen.getByText(/^Each timed case, pull request #3197 against main/)).toBeTruthy()
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1)
    expect(screen.getByText(/each run \(ms, lower is better\)$/)).toBeTruthy()
    expect(screen.getByText(/^CPU over each run/)).toBeTruthy()
    // both examples say round 1: each run is named by its place on its side instead
    expect(screen.getAllByText(/^(main|PR) r\d$/).map((e) => e.textContent)).toEqual(
      expect.arrayContaining(['main r1', 'main r2', 'PR r1', 'PR r2']),
    )
    expect(screen.getByText('Memory over each run, resident MiB (lower is better)')).toBeTruthy()
  })
})
