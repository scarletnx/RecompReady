import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import { OldSwitch } from './OldSwitch'

const info = vi.hoisted(() => vi.fn())
vi.mock('@/lib/toast', () => ({ default: { info } }))

const clearCookies = () => {
  for (const name of ['sws_theme', 'sws_mode']) document.cookie = `${name}=; Path=/; Max-Age=0`
}

// a Storage of its own: the one jsdom gives is missing under some Node versions
const memory = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  }
}

describe('OldSwitch', () => {
  beforeEach(() => {
    clearCookies()
    vi.stubGlobal('localStorage', memory())
    info.mockClear()
  })
  afterEach(() => {
    clearCookies()
    vi.unstubAllGlobals()
  })

  it("makes the old switch's Dark the mode, once, and says so", () => {
    localStorage.setItem(storageKeys.theme, 'dark')
    render(<OldSwitch />)
    expect(document.cookie).toContain('sws_mode=dark')
    expect(localStorage.getItem(storageKeys.theme)).toBeNull()
    expect(info).toHaveBeenCalledTimes(1)
    expect(info.mock.calls[0][0]).toBe(
      "Dark, chosen on this site's old light and dark switch, is now your theme's mode. The Theme menu changes it on every scarletnx.dev site.",
    )
    render(<OldSwitch />)
    expect(info).toHaveBeenCalledTimes(1)
  })

  it('leaves a mode already picked as it is, and drops the old choice', () => {
    document.cookie = 'sws_mode=light; Path=/'
    localStorage.setItem(storageKeys.theme, 'dark')
    render(<OldSwitch />)
    expect(document.cookie).toContain('sws_mode=light')
    expect(document.cookie).not.toContain('sws_mode=dark')
    expect(localStorage.getItem(storageKeys.theme)).toBeNull()
    expect(info).not.toHaveBeenCalled()
  })

  it("takes the old switch's System as Auto, which needs no cookie", () => {
    localStorage.setItem(storageKeys.theme, 'system')
    render(<OldSwitch />)
    expect(document.cookie).not.toContain('sws_mode')
    expect(localStorage.getItem(storageKeys.theme)).toBeNull()
    expect(info).not.toHaveBeenCalled()
  })
})
