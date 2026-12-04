import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { comparePr, rowOf } from '../src/features/recomp-format/shared/compare'
import { runSchema } from '../src/features/recomp-format/shared/run.schemas'
import type { PrRuns } from '../src/features/recomp-format/shared/pr'

// The pull request page as the app builds it, its runs answered here: an interleaved A/B of the format's example
// suite run, three rounds a side, the pull request's cases a little faster
const example = runSchema.parse(
  JSON.parse(
    readFileSync(join(process.cwd(), 'docs', 'format', 'examples', 'amberlith-run.json'), 'utf8'),
  ),
)
function run(id: string, side: 'main' | 'pr', round: number, scale: number) {
  if (example.kind !== 'suite') throw new Error('the example is a suite')
  return rowOf({
    ...example,
    id,
    round,
    ran_at: `2026-12-04T0${round * 2 - (side === 'main' ? 2 : 1)}:00:00Z`,
    build: side === 'pr' ? example.build : { kind: 'main', commit: 'aaaaaaaaaaaa' },
    suite: {
      ...example.suite,
      cases: example.suite.cases.map((c) =>
        typeof c.ms === 'number' ? { ...c, ms: c.ms * scale } : c,
      ),
    },
  })
}
const answer: PrRuns = {
  project: 'scarletnx',
  emulator: 'ScarletNX',
  pr: 3197,
  repo: 'https://github.com/scarletnx/ScarletNX',
  head: example.build.commit,
  groups: comparePr(
    [run('p1', 'pr', 1, 0.7), run('p2', 'pr', 2, 0.71), run('p3', 'pr', 3, 0.69)],
    [run('m1', 'main', 1, 1), run('m2', 'main', 2, 1.01), run('m3', 'main', 3, 0.99)],
  ),
}

test.describe('the pull request page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/runs/pr?**', (route) => route.fulfill({ json: answer }))
  })

  test('draws every chart beside its tables, its sentences spaced as written', async ({ page }) => {
    await page.goto('/pr/scarletnx/3197')
    await expect(page.getByText(/^Each timed case, pull request #3197 against main/)).toBeVisible()
    await expect(page.getByText("Each run's cases by result (more pass is better)")).toBeVisible()
    await expect(
      page.getByText('Memory over each run, resident MiB (lower is better)'),
    ).toBeVisible()
    // the page's own compiler, not the unit tests', makes this text
    await expect(
      page.getByText(/timed cases: 3 faster, 0 slower, 0 the same within the noise, 0 not judged/),
    ).toBeVisible()
  })

  test('fits a phone, its charts and tables scrolling inside it', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto('/pr/scarletnx/3197')
    await expect(page.getByText(/^Each timed case/)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  })
})
