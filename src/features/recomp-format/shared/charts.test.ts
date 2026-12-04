import { describe, expect, it } from 'vitest'
import { changeDomain, changesOf, dodge, niceTicks, percent, sampleAt, summaryRows } from './charts'
import type { Timed } from './compare'

const timed = (name: string, main: number[], pr: number[], verdict: Timed['verdict']): Timed => ({
  suite: 's',
  name,
  main,
  pr,
  mainIds: main.map((_, i) => `m${i}`),
  prIds: pr.map((_, i) => `p${i}`),
  verdict,
})

describe('changesOf', () => {
  it("sets each case against main's median, its noise band main's own runs", () => {
    const { changes, noBase } = changesOf([
      timed('slower', [10, 9, 11], [12, 12.5, 11.5], 'slower'),
      timed('faster', [4, 4.2, 3.8], [3, 3.1, 2.9], 'faster'),
    ])
    expect(noBase).toEqual([])
    expect(changes.map((c) => c.timed.name)).toEqual(['faster', 'slower'])
    expect(changes[0].change).toBeCloseTo(-0.25)
    expect(changes[0].band![0]).toBeCloseTo(-0.05)
    expect(changes[0].band![1]).toBeCloseTo(0.05)
    expect(changes[0].prRuns.map((v) => Number(v.toFixed(3)))).toEqual([-0.25, -0.225, -0.275])
    expect(changes[1].change).toBeCloseTo(0.2)
  })

  it('draws no band for one run of main, and leaves a case with main at 0 ms out, counted', () => {
    const { changes, noBase } = changesOf([
      timed('one', [5], [6], 'one round'),
      timed('zero', [0, 0], [1, 1], 'slower'),
    ])
    expect(changes).toHaveLength(1)
    expect(changes[0].band).toBeNull()
    expect(noBase.map((t) => t.name)).toEqual(['zero'])
  })
})

describe('summaryRows', () => {
  const many = changesOf(
    Array.from({ length: 30 }, (_, i) =>
      timed(`c${i}`, [10, 10.1], [10 + i / 10, 10.1 + i / 10], i === 29 ? 'slower' : 'same'),
    ),
  ).changes

  it('keeps every row when they fit', () => {
    expect(summaryRows(many, 30)).toEqual({ rows: many, hidden: 0 })
  })

  it('keeps the judged cases and the largest changes of the rest, in order, and counts the others', () => {
    const { rows, hidden } = summaryRows(many, 5)
    expect(rows.map((r) => r.timed.name)).toEqual(['c25', 'c26', 'c27', 'c28', 'c29'])
    expect(hidden).toBe(25)
  })
})

describe('changeDomain', () => {
  it('is symmetric, a round number past the widest value', () => {
    const { changes } = changesOf([timed('a', [10, 10], [13, 13], 'slower')])
    expect(changeDomain(changes)).toEqual({ limit: 0.5, past: 0 })
  })

  it('stops at 100 % and counts what is past it', () => {
    const { changes } = changesOf([timed('a', [1, 1], [3, 4], 'slower')])
    expect(changeDomain(changes)).toEqual({ limit: 1, past: 3 })
  })

  it('is never under 5 %', () => {
    const { changes } = changesOf([timed('a', [10, 10], [10.01, 10.01], 'same')])
    expect(changeDomain(changes).limit).toBe(0.05)
  })
})

describe('niceTicks', () => {
  it('gives round steps across the range', () => {
    expect(niceTicks(-0.5, 0.5, 5)).toEqual([-0.5, -0.25, 0, 0.25, 0.5])
    expect(niceTicks(0, 130, 5)).toEqual([0, 50, 100])
    expect(niceTicks(3, 3)).toEqual([3])
  })
})

describe('sampleAt and percent', () => {
  it('takes the nearest sample, none past the end', () => {
    expect(sampleAt([1, 2, 3], 5, 7)).toBe(2)
    expect(sampleAt([1, 2, 3], 5, 30)).toBeNull()
  })

  it('writes a ratio with its sign', () => {
    expect(percent(0.125)).toBe('+12.5 %')
    expect(percent(-0.03)).toBe('-3.0 %')
    expect(percent(0.00001)).toBe('0 %')
  })
})

describe('dodge', () => {
  it('leaves labels that do not meet where they are', () => {
    expect(dodge([10, 40, 80], 13, 0, 100)).toEqual([10, 40, 80])
  })

  it('moves labels that meet apart, in the order given', () => {
    expect(dodge([50, 45, 52], 13, 0, 200)).toEqual([58, 45, 71])
  })

  it('keeps them inside the plot, the lowest moved up', () => {
    expect(dodge([98, 99, 100], 10, 0, 100)).toEqual([80, 90, 100])
  })
})
