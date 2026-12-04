import { median, type Timed, type Verdict } from './compare'

// A timed case as the summary dot plot draws it: each value a ratio to main's median, (value - main) / main, so that
// below 0 is faster (a case's ms: lower is better)
export interface Change {
  timed: Timed
  change: number // the PR's median against main's
  band: [number, number] | null // main's own runs, lowest and highest: the noise; null with one run
  prRuns: number[] // each of the PR's runs
  verdict: Verdict
}

// Every timed case that has a ratio, most faster first; a case whose main median is 0 ms has none, and is counted
export function changesOf(timed: Timed[]): { changes: Change[]; noBase: Timed[] } {
  const changes: Change[] = []
  const noBase: Timed[] = []
  for (const t of timed) {
    const base = median(t.main)
    const pr = median(t.pr)
    if (base === null || pr === null || base === 0) {
      noBase.push(t)
      continue
    }
    const ratio = (v: number) => (v - base) / base
    changes.push({
      timed: t,
      change: ratio(pr),
      band: t.main.length > 1 ? [ratio(Math.min(...t.main)), ratio(Math.max(...t.main))] : null,
      prRuns: t.pr.map(ratio),
      verdict: t.verdict,
    })
  }
  changes.sort((a, b) => a.change - b.change || a.timed.name.localeCompare(b.timed.name))
  return { changes, noBase }
}

// The rows of a summary: all when they fit, else every case judged faster or slower and, after them, the largest
// changes of the rest; in the order of changesOf
export function summaryRows(changes: Change[], most: number): { rows: Change[]; hidden: number } {
  if (changes.length <= most) return { rows: changes, hidden: 0 }
  const judged = changes.filter((c) => c.verdict === 'faster' || c.verdict === 'slower')
  const rest = changes
    .filter((c) => c.verdict !== 'faster' && c.verdict !== 'slower')
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, Math.max(0, most - judged.length))
  const kept = new Set([...judged, ...rest])
  const rows = changes.filter((c) => kept.has(c))
  return { rows, hidden: changes.length - rows.length }
}

// The x axis of a dot plot: symmetric around 0, wide enough for every value up to +-100 %, never under +-5 %; a
// value past it is drawn at the edge, and counted
export function changeDomain(rows: Change[]): { limit: number; past: number } {
  const all = rows.flatMap((r) => [r.change, ...r.prRuns, ...(r.band ?? [])])
  const widest = Math.max(0, ...all.map(Math.abs))
  const limit = Math.min(1, Math.max(0.05, niceCeil(widest * 1.1)))
  return { limit, past: all.filter((v) => Math.abs(v) > limit).length }
}

// Round numbers from lo to hi, about count of them
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) return [lo]
  const step = niceStep((hi - lo) / Math.max(1, count - 1))
  const first = Math.ceil(lo / step - 1e-9) * step
  const ticks: number[] = []
  for (let v = first; v <= hi + step * 1e-9; v += step) ticks.push(Number(v.toPrecision(12)))
  return ticks
}

function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw))
  const f = raw / power
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * power
}

function niceCeil(v: number): number {
  if (v <= 0) return 0
  const power = 10 ** Math.floor(Math.log10(v))
  const f = v / power
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * power
}

// A sampled series' value nearest to t seconds into the run, or null past its end
export function sampleAt(values: number[], interval: number, t: number): number | null {
  const i = Math.round(t / interval)
  return i >= 0 && i < values.length ? values[i] : null
}

// A ratio as the plots write it: +12.5 %, -3.0 %, 0 %
export function percent(ratio: number, digits = 1): string {
  const v = ratio * 100
  if (Math.abs(v) < 0.5 * 10 ** -digits) return '0 %'
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)} %`
}

// Label heights moved apart, each at least gap from the next, as near their own as that allows and inside lo..hi;
// in the order given
export function dodge(ys: number[], gap: number, lo: number, hi: number): number[] {
  const order = ys
    .map((y, i) => ({ y: Math.max(lo, Math.min(hi, y)), i }))
    .sort((a, b) => a.y - b.y)
  for (let k = 1; k < order.length; k++) order[k].y = Math.max(order[k].y, order[k - 1].y + gap)
  const over = order.length ? order[order.length - 1].y - hi : 0
  if (over > 0) {
    order[order.length - 1].y = hi
    for (let k = order.length - 2; k >= 0; k--)
      order[k].y = Math.min(order[k].y, order[k + 1].y - gap)
  }
  const out: number[] = []
  for (const o of order) out[o.i] = o.y
  return out
}
