/*
 * The projects whose runs RecompReady takes (docs/format/README.md): each its slug, the emulator it is
 * here and the address of its index, which the host's fetch.sh downloads.
 *
 *   pnpm recomp:source --list
 *   pnpm recomp:source --add PROJECT EMULATOR INDEX_URL     # e.g. scarletnx ScarletNX https://.../index.json
 *
 * Exit 0 done, 1 refused (an emulator not here, a project's slug or an address that is none), 2 usage.
 */
import { prisma } from '@/server/db'

async function main(argv: string[]): Promise<number> {
  if (argv[0] === '--list' && argv.length === 1) {
    const sources = await prisma.runSource.findMany({
      include: { emulator: true },
      orderBy: { project: 'asc' },
    })
    if (!sources.length) console.log('no run source')
    for (const s of sources)
      console.log(
        `${s.project}: ${s.emulator.name}, ${s.indexUrl}; read ${s.readAt?.toISOString() ?? 'never'}${s.error ? `, failing: ${s.error}` : ''}`,
      )
    return 0
  }
  if (argv[0] !== '--add' || argv.length !== 4) {
    console.error('usage: pnpm recomp:source --list | --add PROJECT EMULATOR INDEX_URL')
    return 2
  }
  const [, project, name, indexUrl] = argv
  if (!/^[a-z0-9][a-z0-9-]{1,63}$/.test(project)) {
    console.error(
      `${project}: not a project's slug (lower-case letters, digits and dashes, 2 to 64)`,
    )
    return 1
  }
  if (!/^https?:\/\/\S+$/.test(indexUrl)) {
    console.error(`${indexUrl}: not an http:// or https:// address`)
    return 1
  }
  const emulator = await prisma.emulator.findUnique({ where: { name } })
  if (!emulator) {
    const names = (await prisma.emulator.findMany({ select: { name: true } })).map((e) => e.name)
    console.error(`${name}: no such emulator here; there are ${names.join(', ') || 'none'}`)
    return 1
  }
  const source = await prisma.runSource.upsert({
    where: { project },
    create: { project, emulatorId: emulator.id, indexUrl },
    update: { emulatorId: emulator.id, indexUrl },
  })
  console.log(`${source.project}: ${name}, ${source.indexUrl}`)
  return 0
}

main(process.argv.slice(2))
  .then(async (code) => {
    await prisma.$disconnect()
    process.exit(code)
  })
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })
