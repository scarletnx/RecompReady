import { prisma } from '@/server/db'
import { buildSections, PROGRESS_EMULATORS, type ReportRow, type SuiteRow } from './progress'

const OS_NAMES = {
  WINDOWS: 'Windows',
  LINUX: 'Linux',
  MACOS: 'macOS',
  FREEBSD: 'FreeBSD',
  OTHER: 'other OS',
} as const

function fieldsOf(values: { value: unknown; customFieldDefinition: { name: string } }[]) {
  return Object.fromEntries(values.map((v) => [v.customFieldDefinition.name, v.value]))
}

// Every approved report and suite run of our emulators, shaped for buildSections.
export async function loadProgressSections() {
  const emulators = await prisma.emulator.findMany({
    where: { name: { in: [...PROGRESS_EMULATORS] } },
    select: { id: true },
  })
  const emulatorIds = emulators.map((e) => e.id)
  const customFieldValues = { include: { customFieldDefinition: { select: { name: true } } } }

  const [pc, handheld, runs] = await Promise.all([
    prisma.pcListing.findMany({
      where: { emulatorId: { in: emulatorIds }, status: 'APPROVED' },
      include: {
        game: { include: { system: true } },
        performance: true,
        emulator: true,
        cpu: true,
        gpu: true,
        customFieldValues,
      },
    }),
    prisma.listing.findMany({
      where: { emulatorId: { in: emulatorIds }, status: 'APPROVED' },
      include: {
        game: { include: { system: true } },
        performance: true,
        emulator: true,
        device: { include: { brand: true } },
        customFieldValues,
      },
    }),
    prisma.progressRun.findMany({
      where: { emulatorId: { in: emulatorIds } },
      include: { system: true, emulator: true },
    }),
  ])

  const reports: ReportRow[] = [
    ...pc.map((l) => ({
      listingId: l.id,
      hostKind: 'pc' as const,
      emulator: l.emulator.name,
      systemId: l.game.systemId,
      systemName: l.game.system.name,
      gameId: l.gameId,
      gameTitle: l.game.title,
      scaleLabel: l.performance.label,
      hostLabel: `${OS_NAMES[l.os]}, ${l.gpu?.modelName ?? l.cpu.modelName}`,
      fields: fieldsOf(l.customFieldValues),
    })),
    ...handheld.map((l) => ({
      listingId: l.id,
      hostKind: 'handheld' as const,
      emulator: l.emulator.name,
      systemId: l.game.systemId,
      systemName: l.game.system.name,
      gameId: l.gameId,
      gameTitle: l.game.title,
      scaleLabel: l.performance.label,
      hostLabel: `${l.device.brand.name} ${l.device.modelName}`,
      fields: fieldsOf(l.customFieldValues),
    })),
  ]

  const suites: SuiteRow[] = runs.map((r) => ({
    id: r.id,
    emulator: r.emulator.name,
    systemId: r.systemId,
    systemName: r.system.name,
    hostLabel: r.hostLabel,
    suiteBuild: r.suiteBuild,
    buildCommit: r.buildCommit,
    buildBranch: r.buildBranch,
    buildDate: r.buildDate.toISOString().slice(0, 10),
    passed: r.passed,
    failed: r.failed,
    skipped: r.skipped,
    details: r.details,
    source: r.source,
  }))

  return buildSections(reports, suites)
}
