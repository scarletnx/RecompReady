import { cookies } from 'next/headers'
import { swsCss, swsPick } from '@/features/sws/shared/pick'

// The reader's SWS theme as a stylesheet, read from their pick's cookies: private to them, so that no cache keeps one
// reader's pick for another (Tracer's nginx answers its style.css the same way)
export async function GET() {
  const jar = await cookies()
  const pick = swsPick(jar.get('sws_theme')?.value, jar.get('sws_mode')?.value)
  return new Response(swsCss(pick.theme, pick.mode), {
    headers: {
      'Content-Type': 'text/css; charset=utf-8',
      'Cache-Control': 'private, no-cache',
      Vary: 'Cookie',
    },
  })
}
