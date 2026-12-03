/*
 * Writes docs/format's JSON Schemas from the format's own schema
 * (src/features/recomp-format/shared/run.schemas.ts), so that they never say another thing; a test
 * fails when the files are not what this writes.
 *
 *   pnpm recomp:schema
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { jsonSchemas } from '@/features/recomp-format/shared/run.schemas'

for (const [name, schema] of Object.entries(jsonSchemas())) {
  const path = join('docs', 'format', name)
  writeFileSync(path, `${JSON.stringify(schema, null, 2)}\n`)
  console.log(`wrote ${path}`)
}
