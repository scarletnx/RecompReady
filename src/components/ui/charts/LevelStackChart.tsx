import { cn } from '@/lib/utils'

export interface LevelBand {
  key: string
  label: string
  color: string
}

export interface LevelStackRow {
  x: string
  counts: Record<string, number>
}

interface Props {
  bands: LevelBand[] // bottom to top
  rows: LevelStackRow[]
  yLabel: string
  className?: string
}

const W = 720
const H = 300
const PAD = { left: 44, right: 12, top: 12, bottom: 44 }
const GAP = 2 // the surface between stacked segments

// A stacked bar per x (a build date), one segment per band, every segment with its own hover text.
// Plain SVG on the server, as the other charts of this folder.
export function LevelStackChart(props: Props) {
  if (props.rows.length === 0) {
    return (
      <div
        className={cn('flex h-40 items-center justify-center rounded-lg border', props.className)}
      >
        <span className="text-sm text-muted-foreground">No data yet</span>
      </div>
    )
  }
  const totals = props.rows.map((r) => props.bands.reduce((s, b) => s + (r.counts[b.key] ?? 0), 0))
  const max = Math.max(1, ...totals)
  const step = niceStep(max)
  const top = Math.ceil(max / step) * step
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const slot = plotW / props.rows.length
  const barW = Math.max(6, Math.min(48, slot * 0.6))
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step)
  const labelEvery = Math.ceil(props.rows.length / 10)

  return (
    <div className={cn('w-full', props.className)}>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {[...props.bands].reverse().map((b) => (
          <li key={b.key} className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: b.color }} />
            {b.label}
          </li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={props.yLabel}>
        <g className="text-muted-foreground">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke="currentColor"
                strokeOpacity={t === 0 ? 0.45 : 0.15}
              />
              <text
                x={PAD.left - 6}
                y={y(t) + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
              >
                {t}
              </text>
            </g>
          ))}
          <text
            x={12}
            y={PAD.top + plotH / 2}
            fontSize={11}
            fill="currentColor"
            textAnchor="middle"
            transform={`rotate(-90 12 ${PAD.top + plotH / 2})`}
          >
            {props.yLabel}
          </text>
        </g>
        {props.rows.map((row, i) => {
          const cx = PAD.left + slot * i + slot / 2
          let base = 0
          return (
            <g key={row.x}>
              {props.bands.map((b) => {
                const n = row.counts[b.key] ?? 0
                if (n === 0) return null
                const y0 = y(base)
                const y1 = y(base + n)
                base += n
                const h = Math.max(1, y0 - y1 - GAP)
                return (
                  <rect
                    key={b.key}
                    x={cx - barW / 2}
                    y={y1}
                    width={barW}
                    height={h}
                    rx={2}
                    fill={b.color}
                  >
                    <title>{`${row.x}: ${n} ${n === 1 ? 'game' : 'games'} ${b.label}`}</title>
                  </rect>
                )
              })}
              {/* a hit target wider than the bar, for the column's total */}
              <rect x={cx - slot / 2} y={PAD.top} width={slot} height={plotH} fill="transparent">
                <title>{`${row.x}: ${totals[i]} games`}</title>
              </rect>
              {i % labelEvery === 0 && (
                <text
                  x={cx}
                  y={H - PAD.bottom + 16}
                  fontSize={11}
                  textAnchor="middle"
                  className="fill-current text-muted-foreground"
                >
                  {row.x.slice(5)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function niceStep(max: number): number {
  const raw = max / 5
  const mag = 10 ** Math.floor(Math.log10(Math.max(raw, 1)))
  for (const m of [1, 2, 5, 10]) if (m * mag >= raw) return m * mag
  return 10 * mag
}
