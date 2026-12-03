/*
 * Imports the ScarletNX workspace's progress records into this EmuReady instance through Prisma:
 * a game record becomes an approved compatibility report (a PC listing or a handheld listing) with
 * its build, fps and evidence as the emulator's custom fields; an Amberlith record becomes a
 * ProgressRun. A record's id fixes its row, so importing the same files again updates them.
 *
 *   pnpm exec tsx scripts/scarlet-progress/import.ts [--dry-run] FILE_OR_DIR...
 *
 * Every file is checked before anything is written: one bad record stops the import, naming each.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  brandOf,
  handheldDevice,
  hostLabel,
  LEVEL_TO_SCALE,
  parseRecord,
  RecordError,
  recordUuid,
  type GameRecord,
  type ProgressRecord,
  type SuiteRecord,
} from '@/features/scarlet-progress/records'
import { prisma } from '@/server/db'
import type { Prisma } from '@orm/client'

const RUNNER = {
  clerkId: 'local:scarlet-progress-runner',
  email: 'runner@scarlet-progress.invalid',
  name: 'ScarletNX progress runner',
}

// Our own projects. Their type is DraVee's word (T746); the descriptions are the projects' own.
const EMULATORS: Record<
  ProgressRecord['emulator'],
  {
    description: string
    repositoryUrl: string
    recompType: 'META_RECOMPILATION' | 'RECOMPILATION'
    targets: string
    builtWith: null
  }
> = {
  ScarletNX: {
    description: 'Static ARM64 to x86 recompiler, with a translation layer for the console.',
    repositoryUrl: 'https://github.com/scarletnx/ScarletNX',
    recompType: 'RECOMPILATION',
    targets: 'x86-64 and ARM64: Linux, Windows, macOS, Android, iOS',
    builtWith: null,
  },
  xspe: {
    description: 'Meta-recompiler in CLISP.',
    repositoryUrl: 'https://github.com/scarletnx/xspe',
    recompType: 'META_RECOMPILATION',
    targets: 'x86-64: Linux',
    builtWith: null,
  },
}

// The custom fields every report of ours carries, per emulator (EmuReady keys them by emulator).
const FIELDS = [
  { name: 'build', label: 'Build', type: 'TEXT' as const },
  { name: 'branch', label: 'Branch', type: 'TEXT' as const },
  { name: 'build_date', label: 'Build date', type: 'TEXT' as const },
  {
    name: 'fps',
    label: 'Median fps',
    type: 'RANGE' as const,
    rangeMin: 0,
    rangeMax: 240,
    rangeUnit: 'fps',
    rangeDecimals: 1,
  },
  { name: 'origin', label: 'Origin', type: 'TEXT' as const },
  { name: 'source', label: 'Evidence from', type: 'TEXT' as const },
  { name: 'game_version', label: 'Game version', type: 'TEXT' as const },
  {
    name: 'recompile_seconds',
    label: 'Recompile time',
    type: 'RANGE' as const,
    rangeMin: 0,
    rangeMax: 86400,
    rangeUnit: 's',
    rangeDecimals: 0,
  },
  {
    name: 'output_mb',
    label: 'Recompiled output',
    type: 'RANGE' as const,
    rangeMin: 0,
    rangeMax: 1000000,
    rangeUnit: 'MB',
    rangeDecimals: 1,
  },
]

function collect(paths: string[]): string[] {
  const out: string[] = []
  for (const p of paths) {
    const st = statSync(p)
    if (st.isDirectory()) {
      for (const entry of readdirSync(p).sort()) {
        const child = join(p, entry)
        if (statSync(child).isDirectory() || entry.endsWith('.json')) out.push(...collect([child]))
      }
    } else {
      out.push(p)
    }
  }
  return out
}

function load(files: string[]): ProgressRecord[] {
  const errors: string[] = []
  const records: ProgressRecord[] = []
  const seen = new Map<string, string>()
  for (const file of files) {
    let value: unknown
    try {
      value = JSON.parse(readFileSync(file, 'utf8'))
    } catch (e) {
      errors.push(`${file} is not JSON: ${(e as Error).message}`)
      continue
    }
    try {
      const record = parseRecord(value, file)
      const first = seen.get(record.id)
      if (first) {
        errors.push(`${file} repeats the id ${record.id} of ${first}`)
        continue
      }
      seen.set(record.id, file)
      records.push(record)
    } catch (e) {
      if (!(e instanceof RecordError)) throw e
      errors.push(e.message)
    }
  }
  if (errors.length) {
    throw new RecordError(
      `${errors.length} of ${files.length} files refused, nothing imported:\n  ${errors.join('\n  ')}`,
    )
  }
  return records
}

type Tx = Prisma.TransactionClient

async function brandId(tx: Tx, name: string): Promise<string> {
  const row = await tx.deviceBrand.upsert({ where: { name }, update: {}, create: { name } })
  return row.id
}

async function systemId(tx: Tx, name: string, created: string[]): Promise<string> {
  const found = await tx.system.findUnique({ where: { name } })
  if (found) return found.id
  created.push(`system "${name}"`)
  return (await tx.system.create({ data: { name } })).id
}

async function emulatorId(
  tx: Tx,
  name: ProgressRecord['emulator'],
  sysId: string,
): Promise<string> {
  const meta = EMULATORS[name]
  const row = await tx.emulator.upsert({
    where: { name },
    update: { ...meta, systems: { connect: { id: sysId } } },
    create: { name, ...meta, systems: { connect: { id: sysId } } },
  })
  for (const [order, f] of FIELDS.entries()) {
    const { name: fieldName, ...rest } = f
    await tx.customFieldDefinition.upsert({
      where: { emulatorId_name: { emulatorId: row.id, name: fieldName } },
      update: { ...rest, displayOrder: order },
      create: { emulatorId: row.id, name: fieldName, ...rest, displayOrder: order },
    })
  }
  return row.id
}

async function fieldIds(tx: Tx, emuId: string): Promise<Record<string, string>> {
  const defs = await tx.customFieldDefinition.findMany({ where: { emulatorId: emuId } })
  return Object.fromEntries(defs.map((d) => [d.name, d.id]))
}

async function gameId(
  tx: Tx,
  record: GameRecord,
  sysId: string,
  runnerId: string,
): Promise<string> {
  const byKey = await tx.game.findFirst({
    where: { systemId: sysId, metadata: { path: ['scarletKey'], equals: record.game.key } },
  })
  if (byKey) {
    if (byKey.title !== record.game.title) {
      await tx.game.update({ where: { id: byKey.id }, data: { title: record.game.title } })
    }
    return byKey.id
  }
  const byTitle = await tx.game.findUnique({
    where: { title_systemId: { title: record.game.title, systemId: sysId } },
  })
  if (byTitle) {
    const metadata = {
      ...((byTitle.metadata as Record<string, unknown> | null) ?? {}),
      scarletKey: record.game.key,
    }
    await tx.game.update({ where: { id: byTitle.id }, data: { metadata } })
    return byTitle.id
  }
  const row = await tx.game.create({
    data: {
      title: record.game.title,
      systemId: sysId,
      metadata: { scarletKey: record.game.key },
      status: 'APPROVED',
      submittedBy: runnerId,
      submittedAt: new Date(record.ran_at),
      approvedBy: runnerId,
      approvedAt: new Date(record.ran_at),
    },
  })
  return row.id
}

function fieldValues(record: GameRecord): Record<string, Prisma.InputJsonValue> {
  const values: Record<string, Prisma.InputJsonValue> = {
    build: record.build.commit,
    branch: record.build.branch,
    build_date: record.build.date,
    origin: record.source.origin,
    source: record.source.ref,
  }
  if (record.game.fps_median !== null) values.fps = Math.round(record.game.fps_median * 10) / 10
  if (record.game.version) values.game_version = record.game.version
  if (record.game.recompile) {
    values.recompile_seconds = Math.round(record.game.recompile.seconds)
    values.output_mb = Math.round(record.game.recompile.output_mb * 10) / 10
  }
  return values
}

function notes(record: GameRecord): string {
  const lines = [...record.game.evidence]
  if (record.game.failure) lines.push(`Ended on: ${record.game.failure}`)
  lines.push(`Level computed from the evidence (${record.source.ref}), never set by hand.`)
  return lines.join('\n')
}

async function importGame(
  tx: Tx,
  record: GameRecord,
  runnerId: string,
  scales: Map<string, number>,
  created: string[],
) {
  const sysId = await systemId(tx, record.system, created)
  const emuId = await emulatorId(tx, record.emulator, sysId)
  const fields = await fieldIds(tx, emuId)
  const gId = await gameId(tx, record, sysId, runnerId)
  const performanceId = scales.get(LEVEL_TO_SCALE[record.game.level])
  if (performanceId === undefined) {
    throw new RecordError(
      `performance scale "${LEVEL_TO_SCALE[record.game.level]}" is missing: run the seed first`,
    )
  }
  const id = recordUuid(record.id)
  const when = new Date(record.ran_at)
  const values = fieldValues(record)
  const hw = record.hardware

  if (hw.kind === 'pc') {
    const cpuBrand = await brandId(tx, brandOf(hw.cpu))
    const cpu = await tx.cpu.upsert({
      where: { brandId_modelName: { brandId: cpuBrand, modelName: hw.cpu } },
      update: {},
      create: { brandId: cpuBrand, modelName: hw.cpu },
    })
    let gpuId: string | null = null
    if (hw.gpu) {
      const gpuBrand = await brandId(tx, brandOf(hw.gpu))
      gpuId = (
        await tx.gpu.upsert({
          where: { brandId_modelName: { brandId: gpuBrand, modelName: hw.gpu } },
          update: {},
          create: { brandId: gpuBrand, modelName: hw.gpu },
        })
      ).id
    }
    const data = {
      gameId: gId,
      emulatorId: emuId,
      performanceId,
      notes: notes(record),
      authorId: runnerId,
      status: 'APPROVED' as const,
      processedAt: when,
      createdAt: when,
      memorySize: hw.ram_gb,
      cpuId: cpu.id,
      gpuId,
      os: hw.os,
      osVersion: hw.os_version,
    }
    await tx.pcListing.upsert({ where: { id }, update: data, create: { id, ...data } })
    for (const [name, value] of Object.entries(values)) {
      await tx.pcListingCustomFieldValue.upsert({
        where: {
          pcListingId_customFieldDefinitionId: {
            pcListingId: id,
            customFieldDefinitionId: fields[name],
          },
        },
        update: { value },
        create: { pcListingId: id, customFieldDefinitionId: fields[name], value },
      })
    }
    return 'pc'
  }

  const device = handheldDevice(hw)
  const socBrand = /^sm\d{4}/i.test(hw.soc) ? 'Qualcomm' : brandOf(hw.soc)
  const soc = await tx.soC.upsert({
    where: { name: hw.soc },
    update: {},
    create: { name: hw.soc, manufacturer: socBrand, gpuModel: hw.gpu },
  })
  const devBrand = await brandId(tx, device.brand)
  const dev = await tx.device.upsert({
    where: { brandId_modelName: { brandId: devBrand, modelName: device.model } },
    update: { socId: soc.id },
    create: { brandId: devBrand, modelName: device.model, socId: soc.id },
  })
  const data = {
    deviceId: dev.id,
    gameId: gId,
    emulatorId: emuId,
    performanceId,
    notes: `${notes(record)}\n${hw.os_version}, ${hw.ram_gb} GB RAM${hw.gpu ? `, ${hw.gpu}` : ''}.`,
    authorId: runnerId,
    status: 'APPROVED' as const,
    processedAt: when,
    createdAt: when,
  }
  await tx.listing.upsert({ where: { id }, update: data, create: { id, ...data } })
  for (const [name, value] of Object.entries(values)) {
    await tx.listingCustomFieldValue.upsert({
      where: {
        listingId_customFieldDefinitionId: { listingId: id, customFieldDefinitionId: fields[name] },
      },
      update: { value },
      create: { listingId: id, customFieldDefinitionId: fields[name], value },
    })
  }
  return 'handheld'
}

async function importSuite(tx: Tx, record: SuiteRecord, created: string[]) {
  const sysId = await systemId(tx, record.system, created)
  const emuId = await emulatorId(tx, record.emulator, sysId)
  const a = record.amberlith
  const data = {
    suite: 'amberlith',
    suiteBuild: a.version,
    emulatorId: emuId,
    systemId: sysId,
    hostKind: record.hardware.kind,
    hostLabel: hostLabel(record.hardware),
    buildCommit: record.build.commit,
    buildBranch: record.build.branch,
    buildDate: new Date(`${record.build.date}T00:00:00Z`),
    ranAt: new Date(record.ran_at),
    passed: a.pass,
    failed: a.fail,
    skipped: a.skipped,
    details: { families: a.families, baseline: a.baseline } as Prisma.InputJsonValue,
    source: record.source.ref,
  }
  await tx.progressRun.upsert({
    where: { id: record.id },
    update: data,
    create: { id: record.id, ...data },
  })
}

async function main(argv: string[]) {
  const dryRun = argv.includes('--dry-run')
  const unknown = argv.filter((a) => a.startsWith('-') && a !== '--dry-run')
  if (unknown.length)
    throw new RecordError(`unknown option ${unknown.join(', ')}: the only one is --dry-run`)
  const paths = argv.filter((a) => !a.startsWith('-'))
  if (paths.length === 0) throw new RecordError('give the record files or folders to import')
  const files = collect(paths)
  const records = load(files)
  const counts = { pc: 0, handheld: 0, amberlith: 0 }
  for (const r of records) {
    if (r.kind === 'amberlith') counts.amberlith++
    else if (r.hardware.kind === 'pc') counts.pc++
    else counts.handheld++
  }
  console.info(
    `${records.length} records in ${files.length} files: ${counts.pc} PC reports, ${counts.handheld} handheld reports, ${counts.amberlith} Amberlith runs`,
  )
  if (dryRun) {
    console.info('--dry-run: checked, nothing written')
    return
  }

  const scales = new Map((await prisma.performanceScale.findMany()).map((s) => [s.label, s.id]))
  const runner = await prisma.user.upsert({
    where: { clerkId: RUNNER.clerkId },
    update: { name: RUNNER.name },
    create: RUNNER,
  })
  const created: string[] = []
  // One transaction per record: a record is in whole or not at all, and a long import holds no lock.
  for (const record of records) {
    await prisma.$transaction(
      async (tx) => {
        if (record.kind === 'amberlith') await importSuite(tx, record, created)
        else await importGame(tx, record, runner.id, scales, created)
      },
      { timeout: 30_000 },
    )
  }
  console.info(
    `imported ${records.length} records${created.length ? `; created ${created.join(', ')}` : ''}`,
  )
}

main(process.argv.slice(2))
  .catch((e) => {
    console.error(e instanceof RecordError ? `import: ${e.message}` : e)
    process.exitCode = e instanceof RecordError ? 2 : 1
  })
  .finally(() => prisma.$disconnect())
