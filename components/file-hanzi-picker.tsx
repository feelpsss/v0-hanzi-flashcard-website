"use client"

import { useEffect, useRef, useState } from "react"
import { FileUp, LoaderCircle } from "lucide-react"
import { ListHanziPicker } from "@/components/list-hanzi-picker"
import { Button } from "@/components/ui/button"
import type { Flashcard } from "@/lib/flashcard"

type FileHanziPickerProps = {
  flashcards: Flashcard[]
  onAddCards: (cards: Flashcard[]) => void
  mobile?: boolean
}

const MAX_FILE_SIZE = 10 * 1024 * 1024
const MAX_PAGES = 20
const HANZI = /\p{Script=Han}/u

export function FileHanziPicker({ flashcards, onAddCards, mobile = false }: FileHanziPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const operationRef = useRef(0)
  const [fileName, setFileName] = useState("")
  const [characters, setCharacters] = useState<string | null>(null)
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")

  useEffect(() => () => { operationRef.current += 1 }, [])

  async function readFile(file: File) {
    const operation = ++operationRef.current
    setFileName(file.name)
    setCharacters(null)
    setError("")
    if (file.size > MAX_FILE_SIZE) {
      setStatus("")
      setError("O arquivo deve ter no máximo 10 MB.")
      return
    }

    let worker: Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>> | undefined
    const report = (message: string) => { if (operationRef.current === operation) setStatus(message) }
    const recognize = async (image: File | HTMLCanvasElement) => {
      if (!worker) {
        report("Preparando reconhecimento de texto. Na primeira vez, os modelos precisam ser baixados...")
        const { createWorker } = await import("tesseract.js")
        worker = await createWorker(["chi_sim", "chi_tra"])
      }
      if (operationRef.current !== operation) throw new Error("Leitura cancelada")
      report("Reconhecendo os hanzis na imagem... Isso pode levar alguns instantes.")
      return (await worker.recognize(image)).data.text
    }

    try {
      report("Lendo arquivo...")
      const extension = file.name.split(".").pop()?.toLowerCase()
      let text = ""
      if (extension === "pdf") {
        const pdfjs = await import("pdfjs-dist")
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString()
        const loadingTask = pdfjs.getDocument({
          data: await file.arrayBuffer(),
          cMapUrl: new URL("/pdfjs/cmaps/", window.location.origin).href,
          cMapPacked: true,
          standardFontDataUrl: new URL("/pdfjs/standard_fonts/", window.location.origin).href,
        })
        const pdf = await loadingTask.promise
        try {
          if (pdf.numPages > MAX_PAGES) throw new Error(`O PDF deve ter no máximo ${MAX_PAGES} páginas.`)
          for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
            if (operationRef.current !== operation) throw new Error("Leitura cancelada")
            report(`Lendo página ${pageNumber} de ${pdf.numPages}...`)
            const page = await pdf.getPage(pageNumber)
            const content = await page.getTextContent()
            const pageText = content.items.map((item) => "str" in item ? item.str : "").join(" ")
            if (HANZI.test(pageText)) {
              text += `\n${pageText}`
            } else {
              const base = page.getViewport({ scale: 1 })
              const scale = Math.min(2, Math.sqrt(8_000_000 / (base.width * base.height)))
              const viewport = page.getViewport({ scale })
              const canvas = document.createElement("canvas")
              canvas.width = Math.ceil(viewport.width)
              canvas.height = Math.ceil(viewport.height)
              try {
                await page.render({ canvas, viewport }).promise
                text += `\n${await recognize(canvas)}`
              } finally {
                canvas.width = 0
                canvas.height = 0
              }
            }
            page.cleanup()
          }
        } finally {
          await loadingTask.destroy()
        }
      } else if (extension === "docx") {
        const mammoth = await import("mammoth")
        text = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value
      } else if (["png", "jpg", "jpeg", "webp", "bmp"].includes(extension ?? "")) {
        text = await recognize(file)
      } else if (["txt", "csv", "md", "json"].includes(extension ?? "")) {
        text = await file.text()
      } else {
        throw new Error("Formato não suportado. Escolha um arquivo TXT, CSV, MD, JSON, DOCX, PDF ou uma imagem PNG, JPG, WEBP ou BMP.")
      }

      const found = Array.from(new Set(Array.from(text).filter((character) => HANZI.test(character)))).join("")
      if (operationRef.current === operation) {
        setCharacters(found)
        setStatus("")
      }
    } catch (cause) {
      if (operationRef.current === operation) {
        setStatus("")
        setError(cause instanceof Error && (cause.message.startsWith("O PDF") || cause.message.startsWith("Formato"))
          ? cause.message
          : "Não foi possível ler o arquivo. Verifique se ele não está protegido e tente novamente. O OCR precisa de conexão para carregar seus modelos.")
      }
    } finally {
      if (worker) await worker.terminate()
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h4 className="font-semibold">Encontre hanzis em um arquivo</h4>
        {mobile ? <p className="text-sm leading-relaxed text-muted-foreground">Envie um documento ou imagem de até 10 MB. PDFs podem ter até 20 páginas. Imagens usam reconhecimento de texto e podem exigir internet.</p> : <><p className="text-sm leading-relaxed text-muted-foreground">Envie um TXT, CSV, MD, JSON, DOCX, PDF ou imagem (PNG, JPG, WEBP ou BMP), de até 10 MB. PDFs podem ter até 20 páginas.</p><p className="text-sm leading-relaxed text-muted-foreground">O arquivo é lido no seu dispositivo e não é armazenado. Imagens e páginas sem texto chinês selecionável usam OCR; revise o resultado. Na primeira utilização, o OCR baixa modelos pela internet. Apenas os hanzis encontrados são consultados na biblioteca.</p></>}
      </div>
      <input ref={inputRef} type="file" className="sr-only" aria-label="Escolher arquivo com hanzis" accept=".txt,.csv,.md,.json,.docx,.pdf,.png,.jpg,.jpeg,.webp,.bmp" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void readFile(file) }} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" disabled={Boolean(status)} onClick={() => inputRef.current?.click()}><FileUp aria-hidden="true" data-icon="inline-start" /> Escolher arquivo</Button>
        {fileName && <span className="min-w-0 break-all text-sm text-muted-foreground">{fileName}</span>}
      </div>
      <div aria-live="polite">
        {status && <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" />{status}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {characters === "" && <p className="text-sm text-muted-foreground">Nenhum hanzi encontrado. Confira o arquivo ou tente uma imagem mais nítida.</p>}
      </div>
      {characters && <ListHanziPicker key={`${fileName}-${characters}`} flashcards={flashcards} onAddCards={onAddCards} initialText={characters} fromFile mobile={mobile} />}
    </div>
  )
}
