"use client"

import { useId, useState } from "react"
import useSWR from "swr"
import { ArrowLeft, Check, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { HANZI_CATALOG_REFERENCES, HSK_LEVELS } from "@/lib/hanzi-data"

import type { Flashcard, FlashcardCategory } from "@/lib/flashcard"

type CategoryHanziPickerProps = {
  categories: FlashcardCategory[]
  flashcards: Flashcard[]
  onAddCards: (cards: Flashcard[]) => void
  onCreateCategory: () => void
  mobile?: boolean
}

export function CategoryHanziPicker({ categories, flashcards, onAddCards, onCreateCategory, mobile = false }: CategoryHanziPickerProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const sectionId = useId()
  const selectedLevel = HSK_LEVELS.find((level) => selectedCategoryId === `platform-${level}`)
  const { data, error, isLoading } = useSWR(selectedLevel ? `platform-${selectedLevel}` : null, async () => {
    const response = await fetch("/api/hanzi/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characters: HANZI_CATALOG_REFERENCES[selectedLevel!] }),
    })
    if (!response.ok) throw new Error("Não foi possível carregar os hanzis.")
    const payload = await response.json() as { characters: { character: string; pinyin: string[]; meanings: string[] }[] }
    const cards = new Map(payload.characters.map((entry) => [entry.character, { hanzi: entry.character, pinyin: entry.pinyin.join(", "), meaning: entry.meanings.join("; ") }]))
    return HANZI_CATALOG_REFERENCES[selectedLevel!].map((hanzi) => cards.get(hanzi) ?? { hanzi, pinyin: "", meaning: "" })
  })
  const presetCategories = HSK_LEVELS.map((level, index) => ({ id: `platform-${level}`, name: `HSK ${index + 1}`, cards: selectedLevel === level ? data ?? [] : [], count: HANZI_CATALOG_REFERENCES[level].length }))
  const allCategories = [...presetCategories, ...categories.map((category) => ({ ...category, count: category.cards.length }))]
  const selectedCategory = allCategories.find((category) => category.id === selectedCategoryId)
  const addedHanzis = new Set(flashcards.map((card) => card.hanzi))
  const availableCards = selectedCategory?.cards.filter((card) => !addedHanzis.has(card.hanzi)) ?? []

  return (
    <div className="flex flex-col gap-4">
      {(!mobile || !selectedCategory) && <>
      <div className="grid gap-2 sm:grid-cols-2" aria-label="Categorias disponíveis">
        {allCategories.map((category) => (
          <Button
            key={category.id}
            type="button"
            variant={selectedCategoryId === category.id ? "secondary" : "outline"}
            className="h-auto min-h-14 justify-between gap-3 py-3 text-left"
            aria-expanded={selectedCategoryId === category.id}
            aria-controls={selectedCategoryId === category.id ? sectionId : undefined}
            onClick={(event) => { if (mobile) event.currentTarget.closest("[data-journey-scroll]")?.scrollTo({ top: 0 }); setSelectedCategoryId((current) => current === category.id ? null : category.id) }}
          >
            <span className="min-w-0 truncate">{category.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{category.count} {category.count === 1 ? "hanzi" : "hanzis"}</span>
          </Button>
        ))}
      </div>

      <Button type="button" variant="outline" size="sm" className="w-fit" onClick={onCreateCategory}>Criar categoria</Button>
      </>}

      {selectedCategory && (
        <section id={sectionId} aria-label={`Hanzis da categoria ${selectedCategory.name}`} className={mobile ? "flex flex-col gap-3" : "flex flex-col gap-3 border-t border-border pt-4"}>
          {mobile && <Button type="button" variant="ghost" className="w-fit -ml-3" onClick={() => setSelectedCategoryId(null)}><ArrowLeft aria-hidden="true" /> Voltar para categorias</Button>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="break-words font-semibold">Hanzis de {selectedCategory.name}</h4>
              <p className="text-sm text-muted-foreground">Selecione os hanzis que deseja estudar.</p>
            </div>
            {selectedCategory.cards.length > 0 && (
              <Button type="button" variant="outline" size="sm" disabled={availableCards.length === 0} onClick={() => onAddCards(availableCards)}>
                <Plus aria-hidden="true" data-icon="inline-start" /> Adicionar todos
              </Button>
            )}
          </div>
          {selectedLevel && isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando hanzis...</p>
          ) : selectedLevel && error ? (
            <p className="text-sm text-destructive">Não foi possível carregar os hanzis desta categoria.</p>
          ) : selectedCategory.cards.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Esta categoria ainda não tem hanzis.</p>
          ) : (
            <ul className={mobile ? "grid grid-cols-2 gap-2" : "grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3"} aria-label={`Hanzis de ${selectedCategory.name}`}>
              {selectedCategory.cards.map((card, index) => {
                const alreadyAdded = addedHanzis.has(card.hanzi)
                return (
                  <li key={`${card.hanzi}-${index}`} className="min-w-0">
                    <button
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => onAddCards([card])}
                      aria-label={alreadyAdded ? `${card.hanzi} já adicionado` : `Adicionar ${card.hanzi}`}
                      className="flex min-h-16 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-left text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span lang="zh" className="hanzi-display text-2xl leading-none">{card.hanzi}</span>
                        {card.pinyin && <span className="truncate text-sm text-muted-foreground">{card.pinyin}</span>}
                      </span>
                      {alreadyAdded ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Plus aria-hidden="true" className="size-4 shrink-0" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
