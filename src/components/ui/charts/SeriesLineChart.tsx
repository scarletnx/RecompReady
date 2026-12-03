import { cn } from '@/lib/utils'

export interface LineSeries {
  name: string
  color: string
  points: { x: string; y: number; label: string }[]
}

interface Props {
  series: LineSeries[]
  yLabel: string
  yMin?: number
  yMax?: number
  unit?: string
  className?: string
}

const W = 720
const H = 260
const PAD = { left: 48, right: 120, top: 12, bottom: 40 }

// One line per series over a shared, ordered x (build dates), 2 px lines and 8 px markers, each marker
// with its hover text; up to four series are also named at their last point.
export function SeriesLineChart(props: Props) {
  const xs = [...new Set(props.series.flatMap((s) => s.points.map((p) => p.x)))].sort()
  if (xs.length === 0) {
    return (
      <div
        className={cn('flex h-40 items-center justify-center rounded-lg border', props.className)}
      >
        <span className="text-sm text-muted-foreground">No data yet</span>
      </div>
    )
  }
  const ys = props.series.flatMap((s) => s.points.map((p) => p.y))
  const lo = props.yMin ?? Math.floor(Math.min(...ys) * 0.9)
  const hiRaw = props.yMax ?? Math.max(...ys) * 1.1
  const hi = hiRaw > lo ? hiRaw : lo + 1
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const x = (v: string) =>
    xs.length === 1 ? PAD.left + plotW / 2 : PAD.left + (xs.indexOf(v) / (xs.length - 1)) * plotW
  const y = (v: number) => PAD.top + plotH - ((v - lo) / (hi - lo)) * plotH
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)
  const labelEvery = Math.ceil(xs.length / 10)
  const direct = props.series.length <= 4

  return (
    <div className={cn('w-full', props.className)}>
      {props.series.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {props.series.map((s) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4" style={{ background: s.color }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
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
                strokeOpacity={0.15}
              />
              <text
                x={PAD.left - 6}
                y={y(t) + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
              >
                {formatTick(t)}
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
          {xs.map((v, i) =>
            i % labelEvery === 0 ? (
              <text
                key={v}
                x={x(v)}
                y={H - PAD.bottom + 16}
                fontSize={11}
                textAnchor="middle"
                fill="currentColor"
              >
                {v.slice(5)}
              </text>
            ) : null,
          )}
        </g>
        {props.series.map((s) => {
          const pts = [...s.points].sort((a, b) => (a.x < b.x ? -1 : a.x > b.x ? 1 : 0))
          const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.x)},${y(p.y)}`).join(' ')
          const last = pts[pts.length - 1]
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />
              {pts.map((p) => (
                <g key={`${p.x}-${p.label}`}>
                  <circle
                    cx={x(p.x)}
                    cy={y(p.y)}
                    r={4}
                    fill={s.color}
                    className="stroke-background"
                    strokeWidth={2}
                  />
                  <circle cx={x(p.x)} cy={y(p.y)} r={10} fill="transparent">
                    <title>{`${s.name}, ${p.label}: ${formatTick(p.y)}${props.unit ?? ''}`}</title>
                  </circle>
                </g>
              ))}
              {direct && last && (
                <text
                  x={x(last.x) + 10}
                  y={y(last.y) + 4}
                  fontSize={11}
                  className="fill-current text-foreground"
                >
                  {`${formatTick(last.y)}${props.unit ?? ''}`}
                  <tspan
                    className="text-muted-foreground"
                    fill="currentColor"
                  >{` ${shortName(s.name)}`}</tspan>
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function formatTick(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1)
}

function shortName(name: string): string {
  return name.length > 16 ? `${name.slice(0, 15)}...` : name
}
