'use client'

import { type PointerEvent, type ReactNode, useState } from 'react'
import {
  type Change,
  changeDomain,
  dodge,
  niceTicks,
  percent,
  sampleAt,
  summaryRows,
} from '../shared/charts'
import type { Timed } from '../shared/compare'

// The pull request page's charts, plain SVG drawn in the browser: one axis each, a legend, which way is better, and
// the page's tables beside them. Main and the pull request are --chart-main and --chart-pr (globals.css, checked
// for contrast and colour blindness on every theme); a run's results take SWS's status fills.

export const SIDE_COLOR = { main: 'var(--chart-main)', pr: 'var(--chart-pr)' } as const
// a side's runs share its colour; the round tells them apart by its dash
const DASHES = ['', '6 3', '2 3', '8 3 2 3']

interface Tip {
  x: number
  y: number
  lines: string[]
}

// A hover note over a chart, in the theme's popover colours; the chart's wrapper is its frame
function useTip() {
  const [tip, setTip] = useState<Tip | null>(null)
  const show = (e: PointerEvent<Element>, lines: string[]) => {
    const frame = (e.currentTarget as Element).closest('[data-chart]')!
    const box = frame.getBoundingClientRect()
    setTip({ x: e.clientX - box.left + frame.scrollLeft, y: e.clientY - box.top, lines })
  }
  const view = tip && (
    <div
      className="pointer-events-none absolute z-10 max-w-xs rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
      style={{ left: tip.x + 12, top: tip.y + 12 }}
    >
      {tip.lines.map((l) => (
        <div key={l}>{l}</div>
      ))}
    </div>
  )
  return { show, hide: () => setTip(null), view }
}

function Frame(props: {
  label: string
  children: ReactNode
  legend?: ReactNode
  note?: ReactNode
}) {
  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-semibold text-foreground">{props.label}</figcaption>
      {props.legend}
      {/* under 600 px a chart scrolls rather than shrink its text past reading */}
      <div data-chart className="relative overflow-x-auto">
        {props.children}
      </div>
      {props.note && <p className="text-xs text-muted-foreground">{props.note}</p>}
    </figure>
  )
}

function Swatch(props: { color: string; kind: 'line' | 'dot' | 'band' | 'tick'; dash?: string }) {
  return (
    <svg width={18} height={10} aria-hidden className="inline-block">
      {props.kind === 'line' && (
        <line
          x1={0}
          x2={18}
          y1={5}
          y2={5}
          style={{ stroke: props.color }}
          strokeWidth={2}
          strokeDasharray={props.dash}
        />
      )}
      {props.kind === 'dot' && <circle cx={9} cy={5} r={4} style={{ fill: props.color }} />}
      {props.kind === 'band' && (
        <rect
          x={0}
          y={1}
          width={18}
          height={8}
          rx={2}
          style={{ fill: props.color }}
          opacity={0.25}
        />
      )}
      {props.kind === 'tick' && (
        <line x1={9} x2={9} y1={0} y2={10} style={{ stroke: props.color }} strokeWidth={1.5} />
      )}
    </svg>
  )
}

function Legend(props: { items: { label: string; swatch: ReactNode }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {props.items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.swatch}
          {i.label}
        </li>
      ))}
    </ul>
  )
}

const cut = (text: string, most: number) =>
  text.length > most ? `${text.slice(0, most - 3)}...` : text
const ms = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v.toPrecision(3))

// The summary of a machine's timed cases: each case a row, its pull request's median against main's as a ratio
// (below 0 is faster), main's own runs shaded as the noise band and each pull request run a tick. A row picks the
// case whose runs the strip below shows.
export function ChangeDotPlot(props: {
  changes: Change[]
  noBase: number
  pr: number
  selected: Timed | null
  onSelect: (t: Timed) => void
}) {
  const [all, setAll] = useState(false)
  const tip = useTip()
  const { rows, hidden } = summaryRows(props.changes, all ? Infinity : 40)
  const { limit, past } = changeDomain(rows)
  const W = 720
  const LABEL = 250
  const RIGHT = 56
  const ROW = 18
  const TOP = 28
  const H = TOP + rows.length * ROW + 8
  const x = (v: number) =>
    LABEL + ((Math.max(-limit, Math.min(limit, v)) + limit) / (2 * limit)) * (W - LABEL - RIGHT)
  const ticks = niceTicks(-limit, limit, 5)
  return (
    <Frame
      label={`Each timed case, pull request #${props.pr} against main (ms, lower is better: left of 0 is faster)`}
      legend={
        <Legend
          items={[
            {
              label: "main's runs: the noise band",
              swatch: <Swatch kind="band" color={SIDE_COLOR.main} />,
            },
            {
              label: `PR #${props.pr}'s median`,
              swatch: <Swatch kind="dot" color={SIDE_COLOR.pr} />,
            },
            {
              label: `each PR #${props.pr} run`,
              swatch: <Swatch kind="tick" color={SIDE_COLOR.pr} />,
            },
          ]}
        />
      }
      note={
        <>
          The change is the pull request&apos;s median against main&apos;s, as a share of
          main&apos;s; a case is faster or slower only when no run of one side falls among the
          other&apos;s.
          {past > 0 && ` ${past} value(s) past ${percent(limit, 0)} are drawn at the edge.`}
          {props.noBase > 0 &&
            ` ${props.noBase} case(s) whose main median is 0 ms have no ratio and are not drawn.`}
          {hidden > 0 && (
            <>
              {' '}
              {hidden} case(s) inside the noise are left out.{' '}
              <button type="button" className="underline" onClick={() => setAll(true)}>
                Show all {props.changes.length}
              </button>
            </>
          )}
        </>
      }
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full min-w-[600px]"
        role="img"
        aria-label="Each timed case's change"
      >
        <g className="text-muted-foreground">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={x(t)}
                x2={x(t)}
                y1={TOP - 6}
                y2={H - 8}
                stroke="currentColor"
                strokeOpacity={t === 0 ? 0.6 : 0.15}
              />
              <text x={x(t)} y={TOP - 12} fontSize={11} textAnchor="middle" fill="currentColor">
                {percent(t, 0)}
              </text>
            </g>
          ))}
        </g>
        {rows.map((r, i) => {
          const cy = TOP + i * ROW + ROW / 2
          const picked = props.selected === r.timed
          const lines = [
            `${r.timed.suite}: ${r.timed.name}`,
            `main ${r.timed.main.map(ms).join(', ')} ms`,
            `PR #${props.pr} ${r.timed.pr.map(ms).join(', ')} ms`,
            `${percent(r.change)}: ${r.verdict === 'same' ? 'the same within the noise' : r.verdict === 'one round' ? 'not judged, one round' : r.verdict}`,
          ]
          return (
            <g
              key={`${r.timed.suite}\u0000${r.timed.name}`}
              role="button"
              tabIndex={0}
              aria-label={lines.join('; ')}
              aria-pressed={picked}
              className="cursor-pointer outline-none"
              onClick={() => props.onSelect(r.timed)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  props.onSelect(r.timed)
                }
              }}
              onPointerMove={(e) => tip.show(e, lines)}
              onPointerLeave={tip.hide}
            >
              <rect
                x={0}
                y={cy - ROW / 2}
                width={W}
                height={ROW}
                className={picked ? 'fill-muted' : 'fill-transparent'}
              />
              <text
                x={LABEL - 8}
                y={cy + 4}
                fontSize={11}
                textAnchor="end"
                className="fill-current text-foreground"
              >
                {cut(`${r.timed.suite}: ${r.timed.name}`, 40)}
              </text>
              {r.band && (
                <rect
                  x={x(r.band[0])}
                  y={cy - 5}
                  width={Math.max(2, x(r.band[1]) - x(r.band[0]))}
                  height={10}
                  rx={2}
                  style={{ fill: SIDE_COLOR.main }}
                  opacity={0.25}
                />
              )}
              {r.prRuns.map((v, k) => (
                <line
                  key={k}
                  x1={x(v)}
                  x2={x(v)}
                  y1={cy - 6}
                  y2={cy + 6}
                  style={{ stroke: SIDE_COLOR.pr }}
                  strokeWidth={1.5}
                  opacity={0.7}
                />
              ))}
              <circle
                cx={x(r.change)}
                cy={cy}
                r={4}
                style={{ fill: SIDE_COLOR.pr }}
                className="stroke-card"
                strokeWidth={2}
              />
              {(r.verdict === 'faster' || r.verdict === 'slower') && (
                <text
                  x={W - RIGHT + 6}
                  y={cy + 4}
                  fontSize={11}
                  className="fill-current text-foreground"
                >
                  {r.verdict}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {tip.view}
    </Frame>
  )
}

// One case's runs on its own ms axis: main's on one line, the pull request's on the other, each run a dot
export function CaseStrip(props: { timed: Timed; pr: number }) {
  const tip = useTip()
  const t = props.timed
  const values = [...t.main, ...t.pr]
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 5)
  const lo = Math.min(ticks[0], ...values)
  const hi = Math.max(ticks[ticks.length - 1], ...values)
  const W = 720
  const LEFT = 90
  const RIGHT = 20
  const H = 92
  const x = (v: number) =>
    hi > lo ? LEFT + ((v - lo) / (hi - lo)) * (W - LEFT - RIGHT) : (LEFT + W - RIGHT) / 2
  const lanes = [
    { side: 'main' as const, label: 'main', y: 22, values: t.main, ids: t.mainIds },
    { side: 'pr' as const, label: `PR #${props.pr}`, y: 50, values: t.pr, ids: t.prIds },
  ]
  return (
    <Frame
      label={`${t.suite}: ${t.name}, each run (ms, lower is better)`}
      legend={
        <Legend
          items={[
            { label: 'main', swatch: <Swatch kind="dot" color={SIDE_COLOR.main} /> },
            { label: `PR #${props.pr}`, swatch: <Swatch kind="dot" color={SIDE_COLOR.pr} /> },
          ]}
        />
      }
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full min-w-[600px]"
        role="img"
        aria-label={`${t.name}, each run`}
      >
        <g className="text-muted-foreground">
          {ticks.map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={8} y2={64} stroke="currentColor" strokeOpacity={0.15} />
              <text x={x(v)} y={82} fontSize={11} textAnchor="middle" fill="currentColor">
                {ms(v)}
              </text>
            </g>
          ))}
        </g>
        {lanes.map((lane) => (
          <g key={lane.side}>
            <text
              x={LEFT - 10}
              y={lane.y + 4}
              fontSize={11}
              textAnchor="end"
              className="fill-current text-foreground"
            >
              {lane.label}
            </text>
            {lane.values.map((v, i) => (
              <g key={`${lane.ids[i]}-${i}`}>
                <circle
                  cx={x(v)}
                  cy={lane.y}
                  r={5}
                  style={{ fill: SIDE_COLOR[lane.side] }}
                  className="stroke-card"
                  strokeWidth={2}
                />
                <circle
                  cx={x(v)}
                  cy={lane.y}
                  r={11}
                  fill="transparent"
                  onPointerMove={(e) => tip.show(e, [`${lane.label}, ${lane.ids[i]}: ${ms(v)} ms`])}
                  onPointerLeave={tip.hide}
                />
              </g>
            ))}
          </g>
        ))}
      </svg>
      {tip.view}
    </Frame>
  )
}

const RESULTS = ['pass', 'fail', 'crash', 'skip'] as const

// Each run's cases by result, a bar a run on one count axis, every segment named in the legend and, where it has
// room, by its count
export function ResultBars(props: { runs: { label: string; counts: Record<string, number> }[] }) {
  const tip = useTip()
  const W = 720
  const LABEL = 150
  const RIGHT = 40
  const ROW = 26
  const H = props.runs.length * ROW + 24
  const most = Math.max(
    1,
    ...props.runs.map((r) => RESULTS.reduce((n, k) => n + (r.counts[k] ?? 0), 0)),
  )
  const ticks = niceTicks(0, most, 5)
  const top = Math.max(most, ticks[ticks.length - 1])
  const x = (v: number) => LABEL + (v / top) * (W - LABEL - RIGHT)
  return (
    <Frame
      label="Each run's cases by result (more pass is better)"
      legend={
        <Legend
          items={RESULTS.map((k) => ({
            label: k,
            swatch: (
              <svg width={12} height={12} aria-hidden>
                <rect width={12} height={12} rx={2} style={{ fill: `var(--run-${k})` }} />
              </svg>
            ),
          }))}
        />
      }
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full min-w-[600px]"
        role="img"
        aria-label="Each run's cases by result"
      >
        <g className="text-muted-foreground">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={x(t)}
                x2={x(t)}
                y1={0}
                y2={H - 20}
                stroke="currentColor"
                strokeOpacity={0.15}
              />
              <text x={x(t)} y={H - 6} fontSize={11} textAnchor="middle" fill="currentColor">
                {t}
              </text>
            </g>
          ))}
        </g>
        {props.runs.map((r, i) => {
          const y = i * ROW + 4
          let at = 0
          return (
            <g key={r.label}>
              <text
                x={LABEL - 8}
                y={y + 13}
                fontSize={11}
                textAnchor="end"
                className="fill-current text-foreground"
              >
                {r.label}
              </text>
              {RESULTS.map((k) => {
                const n = r.counts[k] ?? 0
                if (!n) return null
                const x0 = x(at)
                at += n
                const w = Math.max(1, x(at) - x0 - 2) // a 2 px gap of the card between segments
                return (
                  <g
                    key={k}
                    onPointerMove={(e) => tip.show(e, [`${r.label}: ${n} ${k}`])}
                    onPointerLeave={tip.hide}
                  >
                    <rect
                      x={x0}
                      y={y}
                      width={w}
                      height={18}
                      rx={2}
                      style={{ fill: `var(--run-${k})` }}
                    />
                    {w > 26 && (
                      <text
                        x={x0 + w / 2}
                        y={y + 13}
                        fontSize={11}
                        textAnchor="middle"
                        style={{ fill: `var(--run-on-${k})` }}
                      >
                        {n}
                      </text>
                    )}
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
      {tip.view}
    </Frame>
  )
}

export interface TimeLine {
  label: string // its run: "main r1", "PR r2"
  side: 'main' | 'pr'
  round: number // within its side, from 0: its dash
  interval: number
  values: number[]
}

// Samples over the seconds into each run, one line a run on one axis; the pointer reads every run at its second
export function TimeSeries(props: { label: string; unit: string; lines: TimeLine[] }) {
  const [at, setAt] = useState<number | null>(null)
  const W = 720
  const LEFT = 48
  const RIGHT = 110
  const TOP = 10
  const H = 240
  const BOTTOM = 34
  const end = Math.max(...props.lines.map((l) => (l.values.length - 1) * l.interval), 1)
  const all = props.lines.flatMap((l) => l.values)
  const yTicks = niceTicks(0, Math.max(...all, 1), 5)
  const yTop = Math.max(yTicks[yTicks.length - 1], ...all)
  const xTicks = niceTicks(0, end, 6)
  const x = (t: number) => LEFT + (t / end) * (W - LEFT - RIGHT)
  const y = (v: number) => TOP + (1 - v / yTop) * (H - TOP - BOTTOM)
  const direct = props.lines.length <= 4
  const labelY = dodge(
    props.lines.map((l) => y(l.values[l.values.length - 1] ?? 0) + 4),
    13,
    TOP + 8,
    H - BOTTOM,
  )
  const read = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    setAt(Math.max(0, Math.min(end, ((px - LEFT) / (W - LEFT - RIGHT)) * end)))
  }
  const reading =
    at === null
      ? null
      : props.lines
          .map((l) => ({ l, v: sampleAt(l.values, l.interval, at) }))
          .filter((r): r is { l: TimeLine; v: number } => r.v !== null)
  return (
    <Frame
      label={props.label}
      legend={
        <Legend
          items={props.lines.map((l) => ({
            label: l.label,
            swatch: (
              <Swatch
                kind="line"
                color={SIDE_COLOR[l.side]}
                dash={DASHES[l.round % DASHES.length]}
              />
            ),
          }))}
        />
      }
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full min-w-[600px] touch-none"
        role="img"
        aria-label={props.label}
        onPointerMove={read}
        onPointerLeave={() => setAt(null)}
      >
        <g className="text-muted-foreground">
          {yTicks.map((v) => (
            <g key={v}>
              <line
                x1={LEFT}
                x2={W - RIGHT}
                y1={y(v)}
                y2={y(v)}
                stroke="currentColor"
                strokeOpacity={0.15}
              />
              <text x={LEFT - 6} y={y(v) + 4} fontSize={11} textAnchor="end" fill="currentColor">
                {v}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text
              key={t}
              x={x(t)}
              y={H - BOTTOM + 16}
              fontSize={11}
              textAnchor="middle"
              fill="currentColor"
            >
              {t}
            </text>
          ))}
          <text
            x={(LEFT + W - RIGHT) / 2}
            y={H - 4}
            fontSize={11}
            textAnchor="middle"
            fill="currentColor"
          >
            seconds into the run
          </text>
        </g>
        {props.lines.map((l, n) => {
          const d = l.values.map((v, i) => `${i ? 'L' : 'M'}${x(i * l.interval)},${y(v)}`).join(' ')
          const last = l.values.length - 1
          return (
            <g key={l.label}>
              <path
                d={d}
                fill="none"
                style={{ stroke: SIDE_COLOR[l.side] }}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeDasharray={DASHES[l.round % DASHES.length]}
              />
              {direct && last >= 0 && (
                <text
                  x={x(last * l.interval) + 8}
                  y={labelY[n]}
                  fontSize={11}
                  className="fill-current text-foreground"
                >
                  {`${l.values[last]}${props.unit} ${l.label}`}
                </text>
              )}
            </g>
          )
        })}
        {at !== null && (
          <g>
            <line
              x1={x(at)}
              x2={x(at)}
              y1={TOP}
              y2={H - BOTTOM}
              className="stroke-current text-foreground"
              strokeOpacity={0.4}
            />
            {reading?.map(({ l, v }) => (
              <circle
                key={l.label}
                cx={x(at)}
                cy={y(v)}
                r={4}
                style={{ fill: SIDE_COLOR[l.side] }}
                className="stroke-card"
                strokeWidth={2}
              />
            ))}
          </g>
        )}
      </svg>
      {at !== null && reading && reading.length > 0 && (
        <div className="pointer-events-none absolute right-0 top-0 rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md">
          <div>{at.toFixed(0)} s</div>
          {reading.map(({ l, v }) => (
            <div key={l.label}>
              {l.label}: {v}
              {props.unit}
            </div>
          ))}
        </div>
      )}
    </Frame>
  )
}
