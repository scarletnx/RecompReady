import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CaseStrip, ChangeDotPlot, ResultBars, TimeSeries } from './RunCharts'
import { changesOf } from '../shared/charts'
import type { Timed } from '../shared/compare'

const timed = (name: string, main: number[], pr: number[], verdict: Timed['verdict']): Timed => ({
  suite: 'pace',
  name,
  main,
  pr,
  mainIds: main.map((_, i) => `tracer-${i + 1}`),
  prIds: pr.map((_, i) => `tracer-${i + 11}`),
  verdict,
})

describe('ChangeDotPlot', () => {
  it('draws a row a case, names the judged ones, and picks a case', () => {
    const cases = [
      timed('a frame of 1000 draws', [10, 10.2, 9.9], [7, 7.1, 6.9], 'faster'),
      timed('a blit', [2, 2.1, 1.9], [2, 2.05, 1.95], 'same'),
    ]
    const onSelect = vi.fn()
    render(
      <ChangeDotPlot
        changes={changesOf(cases).changes}
        noBase={0}
        pr={3204}
        selected={null}
        onSelect={onSelect}
      />,
    )
    const rows = screen.getAllByRole('button')
    expect(rows).toHaveLength(2)
    expect(rows[0].getAttribute('aria-label')).toBe(
      'pace: a frame of 1000 draws; main 10.00, 10.20, 9.90 ms; PR #3204 7.00, 7.10, 6.90 ms; -30.0 %: faster',
    )
    expect(screen.getByText('faster')).toBeTruthy()
    fireEvent.click(rows[1])
    expect(onSelect).toHaveBeenCalledWith(cases[1])
  })

  it('leaves the cases inside the noise out past 40 rows, says how many, and shows them on asking', () => {
    const cases = Array.from({ length: 45 }, (_, i) =>
      timed(`case ${i}`, [10, 10.5], [10 + i / 100, 10.4], 'same'),
    )
    render(
      <ChangeDotPlot
        changes={changesOf(cases).changes}
        noBase={2}
        pr={1}
        selected={null}
        onSelect={() => {}}
      />,
    )
    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(40)
    expect(screen.getByText(/2 case\(s\) whose main median is 0 ms/)).toBeTruthy()
    fireEvent.click(screen.getByText('Show all 45'))
    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(45)
  })
})

describe('CaseStrip', () => {
  it("names each side's runs on its own line", () => {
    const { container } = render(
      <CaseStrip timed={timed('a blit', [2, 2.1], [1.5, 1.6], 'faster')} pr={7} />,
    )
    expect(screen.getByText('pace: a blit, each run (ms, lower is better)')).toBeTruthy()
    expect(container.querySelectorAll('circle[r="5"]')).toHaveLength(4)
  })
})

describe('ResultBars', () => {
  it("writes each segment's count where it has room, and leaves an empty result out", () => {
    const { container } = render(
      <ResultBars
        runs={[
          { label: 'main r1 (tracer-1)', counts: { pass: 50, fail: 3, skip: 0, crash: 0 } },
          { label: 'PR r1 (tracer-2)', counts: { pass: 52, fail: 1, skip: 0, crash: 1 } },
        ]}
      />,
    )
    expect(container.querySelectorAll('rect[rx="2"][height="18"]')).toHaveLength(5)
    expect(screen.getByText('50')).toBeTruthy()
    expect(screen.getByText('52')).toBeTruthy()
  })
})

describe('TimeSeries', () => {
  it('names every run in the legend and at its last point, which way is better in its title', () => {
    render(
      <TimeSeries
        label="Memory over each run, resident MiB (lower is better)"
        unit=" MiB"
        lines={[
          { label: 'main r1', side: 'main', round: 0, interval: 5, values: [100, 140] },
          { label: 'PR r1', side: 'pr', round: 0, interval: 5, values: [100, 120] },
        ]}
      />,
    )
    expect(screen.getByText('Memory over each run, resident MiB (lower is better)')).toBeTruthy()
    expect(screen.getByText('main r1')).toBeTruthy()
    expect(screen.getByText('140 MiB main r1')).toBeTruthy()
    expect(screen.getByText('120 MiB PR r1')).toBeTruthy()
  })
})
