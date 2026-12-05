"use client"

import { useId, useState } from "react"
import useSWR from "swr"
import { ArrowLeft, Check, LoaderCircle, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import type { Flashcard } from "@/lib/flashcard"

type CharacterEntry = { character: string; pinyin: string[]; meanings: string[] }

type ListHanziPickerProps = {
  flashcards: Flashcard[]
  onAddCards: (cards: Flashcard[]) => void
  initialText?: string
  fromFile?: boolean
  mobile?: boolean
}

async function fetchCharacters([, characters]: [string, string]): Promise<CharacterEntry[]> {
  const response = await fetch("/api/hanzi/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ characters: JSON.parse(characters) }),
  })
  if (!response.ok) throw new Error("Não foi possível consultar a biblioteca.")
  const data = await response.json() as { characters: CharacterEntry[] }
  return data.characters
}

export function ListHanziPicker({ flashcards, onAddCards, initialText = "", fromFile = false, mobile = false }: ListHanziPickerProps) {
  const [text, setText] = useState(initialText)
  const [submittedText, setSubmittedText] = useState<string | null>(null)
  const [showResults, setShowResults] = useState(false)
  const inputId = useId()
  const characters = Array.from(new Set(Array.from(mobile ? submittedText ?? text : text).filter((character) => /\p{Script=Han}/u.test(character))))
  const tooManyCharacters = characters.length > 5000
  const { data, error, isLoading, mutate } = useSWR(
    (!mobile || showResults) && characters.length > 0 && !tooManyCharacters ? ["hanzi-list", JSON.stringify(characters)] : null,
    fetchCharacters,
    { revalidateOnFocus: false },
  )
  const entries = new Map((data ?? []).map((entry) => [entry.character, entry]))
  const addedHanzis = new Set(flashcards.map((card) => card.hanzi))
  const cards = data ? characters.map((character) => {
    const entry = entries.get(character)
    return { hanzi: character, pinyin: entry?.pinyin.join(", ") ?? "", meaning: entry?.meanings.join("; ") ?? "" }
  }) : []
  const availableCards = cards.filter((card) => !addedHanzis.has(card.hanzi))
  const missingCharacters = cards.filter((card) => !entries.has(card.hanzi))

  return (
    <div className="flex flex-col gap-4">
      {(!mobile || !showResults) && <><Field>
        <h4 className="font-semibold">
          <FieldLabel htmlFor={inputId} className="text-base font-semibold leading-normal">{fromFile ? "Revise os hanzis encontrados" : "Cole sua lista de hanzis"}</FieldLabel>
        </h4>
        <Textarea id={inputId} value={text} onChange={(event) => setText(event.target.value)} placeholder={"Ex.: 喜欢、学习\n水 人 大"} rows={4} maxLength={30000} aria-describedby={`${inputId}-description`} />
        <FieldDescription id={`${inputId}-description`}>{fromFile ? "Corrija ou remova caracteres reconhecidos antes de adicioná-los." : "Palavras são separadas em hanzis individuais. Espaços, pontuação e caracteres repetidos são ignorados."}</FieldDescription>
      </Field>
      {mobile && <Button type="button" disabled={!text.trim()} onClick={(event) => { event.currentTarget.closest("[data-journey-scroll]")?.scrollTo({ top: 0 }); setSubmittedText(text); setShowResults(true) }}>Pesquisar hanzis</Button>}
      </>}
      {mobile && showResults && <Button type="button" variant="ghost" className="w-fit -ml-3" onClick={() => { setShowResults(false); setSubmittedText(null) }}><ArrowLeft aria-hidden="true" /> Voltar para o texto</Button>}
      {(!mobile || showResults) && <div aria-live="polite" className="flex flex-col gap-3">
        {text && characters.length === 0 && <p className="text-sm text-muted-foreground">Nenhum hanzi encontrado no texto.</p>}
        {tooManyCharacters && <p className="text-sm text-destructive">A lista pode conter até 5.000 hanzis diferentes.</p>}
        {isLoading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Consultando a biblioteca...</p>}
        {error && <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-destructive">Não foi possível consultar a biblioteca.</p><Button type="button" variant="outline" size="sm" onClick={() => void mutate()}>Tentar novamente</Button></div>}
        {data && cards.length > 0 && (
          <section className="flex flex-col gap-3 border-t border-border pt-4" aria-label="Hanzis encontrados na lista">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-semibold">Hanzis encontrados</h4>
                <p className="text-sm text-muted-foreground">{cards.length} {cards.length === 1 ? "hanzi encontrado" : "hanzis encontrados"}. Escolha quais deseja estudar.</p>
              </div>
              <Button type="button" variant="outline" size="sm" disabled={availableCards.length === 0} onClick={() => onAddCards(availableCards)}><Plus aria-hidden="true" data-icon="inline-start" /> Adicionar todos</Button>
            </div>
            {missingCharacters.length > 0 && <p className="text-sm text-muted-foreground">Alguns hanzis não têm pinyin ou significado na biblioteca e serão adicionados sem esses dados.</p>}
            <ul className={mobile ? "grid grid-cols-2 gap-2" : "grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3"} aria-label="Hanzis encontrados">
              {cards.map((card) => {
                const alreadyAdded = addedHanzis.has(card.hanzi)
                return <li key={card.hanzi} className="min-w-0"><button type="button" disabled={alreadyAdded} onClick={() => onAddCards([card])} aria-label={alreadyAdded ? `${card.hanzi} já adicionado` : `Adicionar ${card.hanzi}`} className="flex min-h-16 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-left text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60"><span className="flex min-w-0 items-center gap-2"><span lang="zh" className="hanzi-display text-2xl leading-none">{card.hanzi}</span><span className="truncate text-sm text-muted-foreground">{card.pinyin || "Sem dados"}</span></span>{alreadyAdded ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Plus aria-hidden="true" className="size-4 shrink-0" />}</button></li>
              })}
            </ul>
          </section>
        )}
      </div>}
    </div>
  )
}
