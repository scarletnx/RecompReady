import { describe, expect, it, vi } from 'vitest'
import { SWS_THEMES } from '@/features/sws/shared/themes'
import { GET } from './route'

const jar = vi.hoisted(() => new Map<string, string>())
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
  }),
}))

const css = async (theme?: string, mode?: string) => {
  jar.clear()
  if (theme !== undefined) jar.set('sws_theme', theme)
  if (mode !== undefined) jar.set('sws_mode', mode)
  return GET()
}

describe('GET /sws/theme.css', () => {
  it("gives the reader's pick, private to them", async () => {
    const res = await css('fuddles', 'dark')
    expect(await res.text()).toBe(SWS_THEMES['fuddles-dark'])
    expect(res.headers.get('Content-Type')).toBe('text/css; charset=utf-8')
    expect(res.headers.get('Cache-Control')).toBe('private, no-cache')
    expect(res.headers.get('Vary')).toBe('Cookie')
  })

  it('gives Sepia in Auto with no pick, or one that is no theme', async () => {
    expect(await (await css()).text()).toBe(SWS_THEMES['sepia-auto'])
    expect(await (await css('purple', 'light')).text()).toBe(SWS_THEMES['sepia-light'])
  })

  it('gives Default whatever the mode', async () => {
    expect(await (await css('default', 'light')).text()).toBe(SWS_THEMES.default)
  })
})
