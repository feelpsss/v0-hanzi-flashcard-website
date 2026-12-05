import { cp, mkdir } from "node:fs/promises"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"

const require = createRequire(import.meta.url)
const pdfjsDirectory = dirname(require.resolve("pdfjs-dist/package.json"))
const destination = join(process.cwd(), "public", "pdfjs")

await mkdir(destination, { recursive: true })
await Promise.all(
  ["cmaps", "standard_fonts"].map((directory) =>
    cp(join(pdfjsDirectory, directory), join(destination, directory), { recursive: true }),
  ),
)
