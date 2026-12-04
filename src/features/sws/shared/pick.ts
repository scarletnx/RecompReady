import { SWS_THEME_NAMES, SWS_THEMES } from './themes'

// A reader's pick of SWS's themes (wimsy-core's docs/THEMES.md, "The picker"): two cookies of all of scarletnx.dev,
// which every picker's link sets on issues.scarletnx.dev. A value that is none of these reads as Sepia and Auto, and
// Default, dark alone, ignores the mode.
export const SWS_PICKS = SWS_THEME_NAMES
export const SWS_MODES = ['auto', 'light', 'dark'] as const
export type SwsTheme = (typeof SWS_PICKS)[number]
export type SwsMode = (typeof SWS_MODES)[number]
export const SWS_SET = 'https://issues.scarletnx.dev/sws/'
// a theme or mode as the pickers name it: its id with a capital
export const SWS_NAMES = Object.fromEntries(
  [...SWS_PICKS, ...SWS_MODES].map((id) => [id, id[0].toUpperCase() + id.slice(1)]),
) as Record<SwsTheme | SwsMode, string>

export function swsPick(
  theme?: string | null,
  mode?: string | null,
): { theme: SwsTheme; mode: SwsMode } {
  const t = (SWS_PICKS as readonly string[]).includes(theme ?? '') ? (theme as SwsTheme) : 'sepia'
  const m = (SWS_MODES as readonly string[]).includes(mode ?? '') ? (mode as SwsMode) : 'auto'
  return { theme: t, mode: t === 'default' ? 'dark' : m }
}

// The stylesheet of a pick: its roles (--bg, --ink, --surface...), which globals.css's tokens take
export function swsCss(theme: SwsTheme, mode: SwsMode): string {
  return SWS_THEMES[theme === 'default' ? 'default' : `${theme}-${mode}`]
}

// The cookies' values in a Cookie header or document.cookie
export function swsCookies(cookie: string): { theme: string | null; mode: string | null } {
  const value = (name: string) =>
    cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`))?.[1] ?? null
  return { theme: value('sws_theme'), mode: value('sws_mode') }
}

// The class light or dark of a pick, as the app's dark: styles read it; null for Auto, which follows the system
export function swsClass(cookie: string): 'light' | 'dark' | null {
  const read = swsCookies(cookie)
  const pick = swsPick(read.theme, read.mode)
  return pick.mode === 'auto' ? null : pick.mode
}

// A pick's cookie as issues.scarletnx.dev sets it: for all of scarletnx.dev from one of its hosts, else this host's
// own (a development server), a year long
export function swsCookieLine(
  name: 'sws_theme' | 'sws_mode',
  value: string,
  location: { hostname: string; protocol: string },
): string {
  const host = location.hostname
  const domain =
    host === 'scarletnx.dev' || host.endsWith('.scarletnx.dev') ? '; Domain=scarletnx.dev' : ''
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  return `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${secure}`
}

// Run in the page's head before it paints: the class of the reader's pick, over the one next-themes' own script set
// from the system, so that no dark: style flashes the other mode before the app starts
export const SWS_FIRST_PAINT = `try{var c=document.cookie,t=/(?:^|;\\s*)sws_theme=default(?:;|$)/.test(c),m=c.match(/(?:^|;\\s*)sws_mode=(light|dark)(?:;|$)/),v=t?'dark':m&&m[1];if(v){var e=document.documentElement;e.classList.remove('light','dark');e.classList.add(v);e.style.colorScheme=v}}catch(x){}`
