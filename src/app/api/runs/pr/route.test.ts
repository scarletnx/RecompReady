import { describe, expect, it, vi } from 'vitest'
import { GET } from './route'

const loadPrRuns = vi.hoisted(() => vi.fn())
vi.mock('@/features/recomp-format/server/load', () => ({ loadPrRuns }))
vi.mock('next/server', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('next/server')
  return { ...actual, connection: vi.fn() }
})

const get = (query: string) => GET(new Request(`http://localhost/api/runs/pr?${query}`))

describe('GET /api/runs/pr', () => {
  it('refuses a slug or a number that is none, naming them', async () => {
    const res = await get('project=Bad!&pr=x')
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({
      error: "project=Bad! and pr=x: a project's slug and a pull request's number",
    })
    expect(loadPrRuns).not.toHaveBeenCalled()
  })

  it('says a pull request with no runs', async () => {
    loadPrRuns.mockResolvedValueOnce(null)
    const res = await get('project=scarletnx&pr=3197')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'scarletnx has no runs of pull request #3197' })
  })

  it("gives a pull request's runs beside main's", async () => {
    loadPrRuns.mockResolvedValueOnce({ project: 'scarletnx', pr: 3197, groups: [] })
    const res = await get('project=scarletnx&pr=3197')
    expect(res.status).toBe(200)
    expect(loadPrRuns).toHaveBeenCalledWith('scarletnx', 3197)
  })
})
