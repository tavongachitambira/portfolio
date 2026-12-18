/* Regenerates components/hero/pipeline/scene.generated.ts from the drawing in scene.mjs.

     pnpm gen:pipeline

   Run it after changing anything in this folder, and commit the result. A test fails when the committed file is stale. */

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { emitModule, OUTPUT } from "./emit.mjs"
import { buildScene } from "./scene.mjs"

mkdirSync(dirname(OUTPUT), { recursive: true })
writeFileSync(OUTPUT, emitModule(buildScene()))
console.log(`wrote ${OUTPUT}`)
