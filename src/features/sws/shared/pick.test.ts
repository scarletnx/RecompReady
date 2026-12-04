import { describe, expect, it } from 'vitest'
import { SWS_FIRST_PAINT, swsClass, swsCookieLine, swsCookies, swsCss, swsPick } from './pick'
import { SWS_THEME_NAMES, SWS_THEMES } from './themes'

describe('swsPick', () => {
  it('reads a pick, and Sepia in Auto for none or a value that is no theme or mode', () => {
    expect(swsPick('wimsy', 'dark')).toEqual({ theme: 'wimsy', mode: 'dark' })
    expect(swsPick(null, null)).toEqual({ theme: 'sepia', mode: 'auto' })
    expect(swsPick('purple', 'dim')).toEqual({ theme: 'sepia', mode: 'auto' })
  })

  it('takes Default as dark alone, whatever the mode', () => {
    expect(swsPick('default', 'light')).toEqual({ theme: 'default', mode: 'dark' })
  })
})

describe('swsCss', () => {
  it('gives every theme of the picker in each mode, its roles named --sws-<role>', () => {
    for (const theme of SWS_THEME_NAMES) {
      for (const mode of ['auto', 'light', 'dark'] as const) {
        const css = swsCss(theme, mode)
        expect(css, `${theme}-${mode}`).toContain('--sws-bg:')
        expect(css, `${theme}-${mode}`).toContain('--sws-ink:')
        expect(css, `${theme}-${mode}`).not.toMatch(/--(bg|ink|accent|surface):/)
      }
    }
    expect(Object.keys(SWS_THEMES)).toHaveLength((SWS_THEME_NAMES.length - 1) * 3 + 1)
  })
})

describe('swsCookies and swsClass', () => {
  it('read the two cookies among others', () => {
    expect(swsCookies('a=1; sws_theme=fuddles; b=2; sws_mode=light')).toEqual({
      theme: 'fuddles',
      mode: 'light',
    })
    expect(swsCookies('xsws_theme=wimsy')).toEqual({ theme: null, mode: null })
  })

  it('give the class of a mode, dark for Default, none for Auto', () => {
    expect(swsClass('sws_mode=light')).toBe('light')
    expect(swsClass('sws_theme=default; sws_mode=light')).toBe('dark')
    expect(swsClass('sws_mode=auto')).toBeNull()
    expect(swsClass('')).toBeNull()
  })
})

describe('swsCookieLine', () => {
  it('sets the cookie of all of scarletnx.dev from one of its hosts, as the picker does', () => {
    expect(
      swsCookieLine('sws_mode', 'dark', {
        hostname: 'recompready.scarletnx.dev',
        protocol: 'https:',
      }),
    ).toBe('sws_mode=dark; Path=/; Max-Age=31536000; SameSite=Lax; Domain=scarletnx.dev; Secure')
  })

  it("keeps a development server's to itself", () => {
    expect(swsCookieLine('sws_mode', 'light', { hostname: '127.0.0.1', protocol: 'http:' })).toBe(
      'sws_mode=light; Path=/; Max-Age=31536000; SameSite=Lax',
    )
  })
})

describe('SWS_FIRST_PAINT', () => {
  const run = (cookie: string, before: string) => {
    const classes = new Set(before.split(' ').filter(Boolean))
    const root = {
      classList: {
        add: (c: string) => classes.add(c),
        remove: (...c: string[]) => c.forEach((x) => classes.delete(x)),
      },
      style: { colorScheme: '' },
    }
    new Function('document', SWS_FIRST_PAINT)({ cookie, documentElement: root })
    return { classes: [...classes].sort().join(' '), scheme: root.style.colorScheme }
  }

  it("puts the pick's mode over the class the system gave", () => {
    expect(run('sws_mode=dark', 'light')).toEqual({ classes: 'dark', scheme: 'dark' })
    expect(run('sws_theme=default; sws_mode=light', 'light')).toEqual({
      classes: 'dark',
      scheme: 'dark',
    })
  })

  it('leaves Auto, no pick and a value that is no mode to the system', () => {
    expect(run('sws_mode=auto', 'light')).toEqual({ classes: 'light', scheme: '' })
    expect(run('', 'dark')).toEqual({ classes: 'dark', scheme: '' })
    expect(run('sws_mode=darker', 'light')).toEqual({ classes: 'light', scheme: '' })
  })
})
