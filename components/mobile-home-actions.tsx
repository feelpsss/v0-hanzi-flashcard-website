"use client"

import { useEffect, useRef, useState } from "react"
import type { KeyboardEvent } from "react"
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FolderOpen,
  FolderPlus,
  Library,
  List,
  LoaderCircle,
  Plus,
  Search,
  Upload,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PinyinToneInput } from "@/components/pinyin-tone-input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { HanziCharacterSearchResult } from "@/lib/hanzi-character"
import { CategoryHanziPicker } from "@/components/category-hanzi-picker"
import { ListHanziPicker } from "@/components/list-hanzi-picker"
import { FileHanziPicker } from "@/components/file-hanzi-picker"

import type { Flashcard, FlashcardCategory } from "@/lib/flashcard"
type Screen = "choices" | "journey" | null
type JourneySource = "library" | "categories" | "list" | "file"

type MobileHomeActionsProps = {
  flashcards: Flashcard[]
  customCategories: FlashcardCategory[]
  studyMode: "reading" | "writing" | null
  searchQuery: string
  searchResults: HanziCharacterSearchResult[]
  selectedResultIndex: number
  isSearching: boolean
  hasSearched: boolean
  searchError: string
  hasMoreResults: boolean
  isCreatingCategory: boolean
  categoryName: string
  onStudyModeChange: (mode: "reading" | "writing") => void
  onStudy: () => void
  onOpenCatalog: () => void
  onAddCategory: (cards: Flashcard[]) => void
  onDeleteCard: (index: number) => void
  onExport: () => void
  onImport: () => void
  onCreateCategory: () => void
  onToggleCategoryForm: () => void
  onCancelCategory: () => void
  onCategoryNameChange: (name: string) => void
  onSearchChange: (query: string) => void
  onSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  onAddSearchResult: (result: HanziCharacterSearchResult) => void
  onLoadMoreResults: () => void
}

const searchResultId = (index: number) => `mobile-home-hanzi-search-result-${index}`

export function MobileHomeActions({
  flashcards,
  customCategories,
  studyMode,
  searchQuery,
  searchResults,
  selectedResultIndex,
  isSearching,
  hasSearched,
  searchError,
  hasMoreResults,
  isCreatingCategory,
  categoryName,
  onStudyModeChange,
  onStudy,
  onOpenCatalog,
  onAddCategory,
  onDeleteCard,
  onExport,
  onImport,
  onCreateCategory,
  onToggleCategoryForm,
  onCancelCategory,
  onCategoryNameChange,
  onSearchChange,
  onSearchKeyDown,
  onAddSearchResult,
  onLoadMoreResults,
}: MobileHomeActionsProps) {
  const [screen, setScreen] = useState<Screen>(null)
  const [journeySource, setJourneySource] = useState<JourneySource>("library")
  const [isJourneyReviewExpanded, setIsJourneyReviewExpanded] = useState(true)
  const [isCollectionExpanded, setIsCollectionExpanded] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (screen !== "journey" || journeySource !== "library") return
    const frame = window.requestAnimationFrame(() => searchInputRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [screen, journeySource])

  useEffect(() => {
    if (screen !== "journey" || journeySource !== "library" || selectedResultIndex < 0) return
    document.getElementById(searchResultId(selectedResultIndex))?.scrollIntoView({ block: "nearest" })
  }, [screen, journeySource, selectedResultIndex])

  const openJourney = (source: JourneySource) => {
    setJourneySource(source)
    if (source === "library") onSearchChange("")
    setIsJourneyReviewExpanded(true)
    setScreen("journey")
  }

  const closeScreen = () => setScreen(null)
  const categoryNameExists = customCategories.some(
    (category) => category.name.trim().toLocaleLowerCase() === categoryName.trim().toLocaleLowerCase(),
  )

  return (
    <>
      <section className="mx-auto mt-auto w-full max-w-xl pb-3 md:hidden" aria-label="Ações principais">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Button type="button" variant="ghost" className="h-14 w-full justify-start gap-3 rounded-none px-4 text-left text-base" onClick={() => setScreen("choices")}>
            <Plus aria-hidden="true" className="size-5 text-primary" />
            Adicionar flashcards
          </Button>
          <div className="mx-4 border-t border-border" />
          <Button type="button" variant="ghost" className="h-14 w-full justify-start gap-3 rounded-none px-4 text-left text-base" onClick={onOpenCatalog}>
            <Library aria-hidden="true" className="size-5 text-primary" />
            Acessar biblioteca
          </Button>
        </div>
      </section>

      <footer className="sticky bottom-0 z-40 -mx-4 border-t border-border bg-background/95 px-4 pt-2 shadow-[0_-8px_24px_-18px_rgba(0,0,0,0.45)] backdrop-blur supports-[backdrop-filter]:bg-background/85 md:hidden" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex max-h-[min(78dvh,680px)] w-full max-w-xl flex-col">
          <div className="flex min-h-10 w-full items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <BookOpen aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <span className="truncate text-sm font-medium">{flashcards.length} {flashcards.length === 1 ? "flashcard adicionado" : "flashcards adicionados"}</span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-expanded={isCollectionExpanded}
              aria-controls={isCollectionExpanded ? "mobile-flashcard-collection" : undefined}
              aria-label={isCollectionExpanded ? "Recolher flashcards" : "Expandir flashcards"}
              onClick={() => setIsCollectionExpanded((expanded) => !expanded)}
            >
              {isCollectionExpanded ? <ChevronDown aria-hidden="true" /> : <ChevronUp aria-hidden="true" />}
            </Button>
          </div>

          {isCollectionExpanded && (
            <div id="mobile-flashcard-collection" className="flex min-h-0 flex-col gap-3 overflow-y-auto pb-3">
              {flashcards.length > 0 ? (
                <div aria-label="Flashcards adicionados" className="flex max-h-[20dvh] flex-wrap content-start gap-2 overflow-y-auto rounded-lg border border-border p-2">
                  {flashcards.map((card, index) => (
                    <div key={`${card.hanzi}-${index}`} className="group relative flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-card text-2xl leading-none" title={card.hanzi}>
                      <span className="truncate">{card.hanzi}</span>
                      <button
                        type="button"
                        onClick={() => onDeleteCard(index)}
                        aria-label={`Remover ${card.hanzi}`}
                        className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">Adicione flashcards para vê-los aqui.</p>
              )}

              {isCreatingCategory ? (
                <div className="flex flex-col gap-2">
                  <label htmlFor="mobile-category-name" className="text-sm font-medium">Nome da categoria</label>
                  <Input id="mobile-category-name" value={categoryName} onChange={(event) => onCategoryNameChange(event.target.value)} placeholder="Ex.: Vocabulário da semana" />
                  {categoryName.trim() && categoryNameExists && <p className="text-sm text-destructive" role="alert">Já existe uma categoria com esse nome.</p>}
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" onClick={onCancelCategory}>Cancelar</Button>
                    <Button type="button" disabled={!categoryName.trim() || categoryNameExists || flashcards.length === 0} onClick={onCreateCategory}>Salvar categoria</Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <Button type="button" variant="outline" size="sm" className="h-auto min-h-12 flex-col gap-1 px-1 py-2 text-xs" disabled={flashcards.length === 0} onClick={onExport}>
                    <Download aria-hidden="true" className="size-4" /> Exportar
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="h-auto min-h-12 flex-col gap-1 px-1 py-2 text-xs" onClick={onImport}>
                    <Upload aria-hidden="true" className="size-4" /> Importar
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="h-auto min-h-12 flex-col gap-1 px-1 py-2 text-xs" disabled={flashcards.length === 0} onClick={onToggleCategoryForm}>
                    <FolderPlus aria-hidden="true" className="size-4" /> Categoria
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-border pt-2">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Modo de estudo</p>
              <div className="inline-flex rounded-lg border border-border bg-muted p-1" role="group" aria-label="Modo de estudo">
                <button type="button" onClick={() => onStudyModeChange("reading")} aria-pressed={studyMode === "reading"} className={`rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${studyMode === "reading" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>Leitura</button>
                <button type="button" onClick={() => onStudyModeChange("writing")} aria-pressed={studyMode === "writing"} className={`rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${studyMode === "writing" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>Escrita</button>
              </div>
            </div>
            <Button type="button" className="h-11 w-full" disabled={flashcards.length === 0 || studyMode === null} onClick={onStudy}>
              <BookOpen aria-hidden="true" data-icon="inline-start" /> Estudar <span className="ml-1 text-xs opacity-80">{flashcards.length}</span>
            </Button>
          </div>
        </div>
      </footer>

      <Dialog open={screen === "choices"} onOpenChange={(open) => !open && closeScreen()}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pr-7 text-left">
            <DialogTitle>Adicionar flashcards</DialogTitle>
            <DialogDescription>Selecione a fonte dos flashcards.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => openJourney("library")}><Search aria-hidden="true" data-icon="inline-start" />Da biblioteca</Button>
            <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => openJourney("categories")}><FolderOpen aria-hidden="true" data-icon="inline-start" />De uma categoria</Button>
            <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => openJourney("list")}><List aria-hidden="true" data-icon="inline-start" />De uma lista</Button>
            <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => openJourney("file")}><Upload aria-hidden="true" data-icon="inline-start" />De um arquivo</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={screen === "journey"} onOpenChange={(open) => !open && closeScreen()}>
        <DialogContent
          showCloseButton={false}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            if (journeySource === "library") window.requestAnimationFrame(() => searchInputRef.current?.focus())
          }}
          className="!fixed !inset-0 !left-0 !top-0 !h-[100dvh] !max-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 !gap-0 !rounded-none !border-0 !p-0 flex flex-col overflow-hidden sm:!max-w-none"
        >
          <DialogHeader className="shrink-0 border-b border-border px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] text-left">
            <div className="flex items-center gap-3">
              <Button type="button" variant="ghost" size="icon" aria-label="Voltar para início" onClick={closeScreen}>
                <ArrowLeft aria-hidden="true" />
              </Button>
              <div className="min-w-0">
                <DialogTitle>Adicionar flashcards</DialogTitle>
                <DialogDescription className="mt-1">Pesquise e revise seus hanzis sem sair desta jornada.</DialogDescription>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 rounded-lg border border-border bg-muted p-1" role="tablist" aria-label="Origem dos hanzis">
              <button
                id="journey-library-tab"
                type="button"
                role="tab"
                aria-selected={journeySource === "library"}
                aria-controls="journey-source-panel"
                onClick={() => setJourneySource("library")}
                className={`min-h-10 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${journeySource === "library" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >Biblioteca</button>
              <button
                id="journey-categories-tab"
                type="button"
                role="tab"
                aria-selected={journeySource === "categories"}
                aria-controls="journey-source-panel"
                onClick={() => setJourneySource("categories")}
                className={`min-h-10 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${journeySource === "categories" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >Categorias</button>
              <button
                id="journey-list-tab"
                type="button"
                role="tab"
                aria-selected={journeySource === "list"}
                aria-controls="journey-source-panel"
                onClick={() => setJourneySource("list")}
                className={`min-h-10 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${journeySource === "list" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >Lista</button>
              <button
                id="journey-file-tab"
                type="button"
                role="tab"
                aria-selected={journeySource === "file"}
                aria-controls="journey-source-panel"
                onClick={() => setJourneySource("file")}
                className={`min-h-10 rounded-md px-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${journeySource === "file" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >Arquivo</button>
            </div>
          </DialogHeader>

          <div id="journey-source-panel" role="tabpanel" aria-labelledby={journeySource === "library" ? "journey-library-tab" : journeySource === "categories" ? "journey-categories-tab" : journeySource === "file" ? "journey-file-tab" : "journey-list-tab"} className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
            {journeySource === "library" ? (
              <>
                <div className="relative shrink-0">
                  <label htmlFor="mobile-home-hanzi-search" className="sr-only">Pesquisar Hanzi, pinyin ou significado</label>
                  <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <PinyinToneInput
                    ref={searchInputRef}
                    trackNeutralToneForSearch
                    id="mobile-home-hanzi-search"
                    data-search-surface="mobile"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={searchResults.length > 0}
                    aria-controls={searchResults.length > 0 ? "mobile-home-hanzi-search-results" : undefined}
                    aria-activedescendant={selectedResultIndex >= 0 ? searchResultId(selectedResultIndex) : undefined}
                    autoComplete="off"
                    inputMode="search"
                    placeholder="Ex.: 水, shui ou água"
                    value={searchQuery}
                    onValueChange={onSearchChange}
                    onKeyDown={onSearchKeyDown}
                    className={`h-12 pl-10 ${searchQuery ? "pr-10" : ""}`}
                  />
                  {searchQuery && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => onSearchChange("")}
                      aria-label="Limpar pesquisa e redefinir resultados"
                      className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                    >
                      <X aria-hidden="true" />
                    </Button>
                  )}
                </div>
                <div aria-live="polite" className="mt-3 min-h-0 flex-1 overflow-y-auto rounded-lg">
                  {isSearching && <p className="flex items-center gap-2 px-1 py-3 text-sm text-muted-foreground"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Buscando no catálogo completo...</p>}
                  {searchError && <p className="px-1 py-3 text-sm text-destructive">{searchError}</p>}
                  {hasSearched && searchResults.length === 0 && !searchError && <p className="px-1 py-3 text-sm text-muted-foreground">Nenhum Hanzi encontrado para essa busca.</p>}
                  {searchResults.length > 0 && (
                    <ul id="mobile-home-hanzi-search-results" role="listbox" aria-label="Resultados da pesquisa de Hanzi" className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3">
                      {searchResults.map((result, index) => {
                        const alreadyAdded = flashcards.some((card) => card.hanzi === result.character)
                        const isSelected = selectedResultIndex === index
                        return (
                          <li key={result.character} role="presentation" className="min-w-0">
                            <button
                              id={searchResultId(index)}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              aria-label={alreadyAdded ? `${result.character} já adicionado` : `Adicionar ${result.character}`}
                              tabIndex={-1}
                              disabled={alreadyAdded}
                              onClick={() => onAddSearchResult(result)}
                              className={`flex min-h-16 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-left text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60 ${isSelected ? "border-primary bg-primary/10 ring-1 ring-primary/50" : ""}`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span lang="zh" className="hanzi-display text-2xl leading-none">{result.character}</span>
                                {result.pinyin?.length > 0 && <span className="truncate text-sm text-muted-foreground">{result.pinyin.join(", ")}</span>}
                              </span>
                              {alreadyAdded ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Plus aria-hidden="true" className="size-4 shrink-0" />}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  {hasMoreResults && <Button type="button" variant="outline" className="mb-2 w-full" disabled={isSearching} onClick={onLoadMoreResults}>{isSearching && <LoaderCircle aria-hidden="true" className="mr-2 size-4 animate-spin" />}Carregar mais resultados</Button>}
                </div>
              </>
            ) : journeySource === "list" ? (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <ListHanziPicker flashcards={flashcards} onAddCards={onAddCategory} />
              </div>
            ) : journeySource === "file" ? (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <FileHanziPicker flashcards={flashcards} onAddCards={onAddCategory} />
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <CategoryHanziPicker
                  categories={customCategories}
                  flashcards={flashcards}
                  onAddCards={onAddCategory}
                  onCreateCategory={() => { closeScreen(); onOpenCatalog() }}
                />
              </div>
            )}
          </div>

          <section className="shrink-0 border-t border-border bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3" aria-labelledby="journey-review-title">
            <div className="mb-2 flex items-center justify-between gap-3">
              <button
                type="button"
                className="flex min-h-10 min-w-0 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-expanded={isJourneyReviewExpanded}
                aria-controls="journey-selected-cards"
                onClick={() => setIsJourneyReviewExpanded((expanded) => !expanded)}
              >
                <span className="min-w-0">
                  <span id="journey-review-title" className="block truncate text-sm font-semibold">Hanzis adicionados</span>
                  <span className="block text-xs text-muted-foreground">{flashcards.length} {flashcards.length === 1 ? "selecionado" : "selecionados"}</span>
                </span>
                {isJourneyReviewExpanded ? <ChevronDown aria-hidden="true" className="size-4 shrink-0" /> : <ChevronUp aria-hidden="true" className="size-4 shrink-0" />}
              </button>
              <Button type="button" className="shrink-0" onClick={closeScreen}>Concluir</Button>
            </div>
            {isJourneyReviewExpanded && (
              flashcards.length > 0 ? (
                <ul id="journey-selected-cards" aria-label="Revisar hanzis adicionados" className="flex max-h-[15dvh] flex-wrap content-start gap-2 overflow-y-auto rounded-lg border border-border p-2">
                  {flashcards.map((card, index) => (
                    <li key={`${card.hanzi}-${index}`} className="group relative flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-card text-xl leading-none">
                      <span lang="zh">{card.hanzi}</span>
                      <button type="button" onClick={() => onDeleteCard(index)} aria-label={`Remover ${card.hanzi}`} className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground">×</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p id="journey-selected-cards" className="rounded-lg border border-dashed border-border px-3 py-2 text-center text-xs text-muted-foreground">Os hanzis adicionados aparecerão aqui.</p>
              )
            )}
          </section>
        </DialogContent>
      </Dialog>
    </>
  )
}
