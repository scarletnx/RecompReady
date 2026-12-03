import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

async function contentSecurityPolicy(): Promise<string> {
  const config = (await import('../next.config')).default
  const rules = (await config.headers?.()) ?? []
  const header = rules.flatMap((r) => r.headers).find((h) => h.key === 'Content-Security-Policy')
  if (!header) throw new Error('no Content-Security-Policy header in next.config')
  return header.value
}

it('upgrades insecure requests on an https instance', async () => {
  vi.stubEnv('NEXT_PUBLIC_ENABLE_SENTRY', '')
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://emuready.com')
  const csp = await contentSecurityPolicy()
  expect(csp).toContain('upgrade-insecure-requests')
  expect(csp).toContain('block-all-mixed-content')
})

it('leaves them out on an instance served over plain http, whose assets would not load', async () => {
  vi.stubEnv('NEXT_PUBLIC_ENABLE_SENTRY', '')
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://192.168.1.45:3000')
  const csp = await contentSecurityPolicy()
  expect(csp).not.toContain('upgrade-insecure-requests')
  expect(csp).not.toContain('block-all-mixed-content')
  expect(csp).toContain("default-src 'self'")
})
