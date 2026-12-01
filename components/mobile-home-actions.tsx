"use client"

import { useEffect, useRef, useState } from "react"
import type { KeyboardEvent } from "react"
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  FolderOpen,
  FolderPlus,
  Library,
  LoaderCircle,
  Plus,
  Search,
  Upload,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { HanziCharacterSearchResult } from "@/lib/hanzi-character"

type Category = { id: string; name: string; cards: any[] }
type Screen = "choices" | "search" | "categories" | null

type MobileHomeActionsProps = {
  flashcards: any[]
  customCategories: Category[]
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
  onAddCategory: (cards: any[]) => void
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
  const [isCollectionExpanded, setIsCollectionExpanded] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (screen !== "search") return
    const frame = window.requestAnimationFrame(() => searchInputRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [screen])

  useEffect(() => {
    if (screen !== "search" || selectedResultIndex < 0) return
    document.getElementById(searchResultId(selectedResultIndex))?.scrollIntoView({ block: "nearest" })
  }, [screen, selectedResultIndex])

  const openSearch = () => {
    onSearchChange("")
    setScreen("search")
  }

  const closeScreen = () => setScreen(null)
  const categoryNameExists = customCategories.some(
    (category) => category.name.trim().toLocaleLowerCase() === categoryName.trim().toLocaleLowerCase(),
  )

  return (
    <>
      <section className="mx-auto flex w-full max-w-xl flex-col gap-3 md:hidden" aria-label="Ações principais">
        <Button type="button" className="h-16 justify-start gap-3 text-base" onClick={() => setScreen("choices")}>
          <Plus aria-hidden="true" data-icon="inline-start" />
          Adicionar flashcards
        </Button>
        <Button type="button" variant="outline" className="h-16 justify-start gap-3 text-base" onClick={onOpenCatalog}>
          <Library aria-hidden="true" data-icon="inline-start" />
          Acessar biblioteca
        </Button>
      </section>

      <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pt-2 shadow-[0_-8px_24px_-18px_rgba(0,0,0,0.45)] backdrop-blur supports-[backdrop-filter]:bg-background/85 md:hidden" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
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
            <DialogDescription>Escolha de onde deseja adicionar caracteres.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Button type="button" variant="outline" className="h-auto justify-start gap-3 py-4 text-left" onClick={openSearch}>
              <Search aria-hidden="true" className="size-5 shrink-0" />
              <span><span className="block font-medium">Da biblioteca</span><span className="block text-xs font-normal text-muted-foreground">Pesquise por caractere, pinyin ou significado</span></span>
            </Button>
            <Button type="button" variant="outline" className="h-auto justify-start gap-3 py-4 text-left" onClick={() => setScreen("categories")}>
              <FolderOpen aria-hidden="true" className="size-5 shrink-0" />
              <span><span className="block font-medium">De uma categoria</span><span className="block text-xs font-normal text-muted-foreground">Adicione um conjunto já criado</span></span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={screen === "search"} onOpenChange={(open) => !open && closeScreen()}>
        <DialogContent
          showCloseButton={false}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            window.requestAnimationFrame(() => searchInputRef.current?.focus())
          }}
          className="!fixed !inset-0 !left-0 !top-0 !h-[100dvh] !max-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 !gap-0 !rounded-none !border-0 !p-0 flex flex-col overflow-hidden sm:!max-w-none"
        >
          <DialogHeader className="shrink-0 border-b border-border px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-left">
            <div className="flex items-center gap-3">
              <Button type="button" variant="ghost" size="icon" aria-label="Voltar para início" onClick={closeScreen}>
                <ArrowLeft aria-hidden="true" />
              </Button>
              <div className="min-w-0">
                <DialogTitle>Pesquisar na biblioteca</DialogTitle>
                <DialogDescription className="mt-1">Adicione caracteres à sua lista de estudo.</DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-4">
            <div className="relative shrink-0">
              <label htmlFor="mobile-home-hanzi-search" className="sr-only">Pesquisar Hanzi, pinyin ou significado</label>
              <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                id="mobile-home-hanzi-search"
                data-search-surface="mobile"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={searchResults.length > 0}
                aria-controls={searchResults.length > 0 ? "mobile-home-hanzi-search-results" : undefined}
                aria-activedescendant={selectedResultIndex >= 0 ? searchResultId(selectedResultIndex) : undefined}
                autoComplete="off"
                inputMode="search"
                placeholder="Ex.: 水, shuǐ ou água"
                value={searchQuery}
                onChange={(event) => onSearchChange(event.target.value)}
                onKeyDown={onSearchKeyDown}
                className="h-12 pl-10"
              />
            </div>
            <div aria-live="polite" className="min-h-0 flex-1 overflow-y-auto rounded-lg">
              {isSearching && <p className="flex items-center gap-2 px-1 py-3 text-sm text-muted-foreground"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Buscando no catálogo completo...</p>}
              {searchError && <p className="px-1 py-3 text-sm text-destructive">{searchError}</p>}
              {hasSearched && searchResults.length === 0 && !searchError && <p className="px-1 py-3 text-sm text-muted-foreground">Nenhum Hanzi encontrado para essa busca.</p>}
              {searchResults.length > 0 && (
                <ul id="mobile-home-hanzi-search-results" role="listbox" aria-label="Resultados da pesquisa de Hanzi" className="flex flex-col gap-2 pb-3">
                  {searchResults.map((result, index) => {
                    const alreadyAdded = flashcards.some((card) => card.hanzi === result.character)
                    const isSelected = selectedResultIndex === index
                    return (
                      <li key={result.character} role="presentation" className="min-w-0">
                        <Button
                          id={searchResultId(index)}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          tabIndex={-1}
                          variant={alreadyAdded ? "secondary" : "outline"}
                          disabled={alreadyAdded}
                          onClick={() => onAddSearchResult(result)}
                          className={`h-auto min-h-16 w-full justify-between gap-3 p-3 text-left ${isSelected ? "border-primary bg-primary/10 ring-1 ring-primary/50" : ""}`}
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <span lang="zh" className="text-3xl leading-none">{result.character}</span>
                            <span className="min-w-0"><span className="block truncate text-sm font-medium">{result.pinyin?.join(", ") || "Pinyin indisponível"}</span><span className="block truncate text-xs text-muted-foreground">{result.meanings?.join("; ") || "Significado indisponível"}</span></span>
                          </span>
                          <span className="shrink-0 text-xs">{alreadyAdded ? "Adicionado" : <><Plus aria-hidden="true" className="mr-1 inline size-4" />Adicionar</>}</span>
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
              {hasMoreResults && <Button type="button" variant="outline" className="mb-2 w-full" disabled={isSearching} onClick={onLoadMoreResults}>{isSearching && <LoaderCircle aria-hidden="true" className="mr-2 size-4 animate-spin" />}Carregar mais resultados</Button>}
            </div>
            <p className="shrink-0 border-t border-border pt-3 text-xs text-muted-foreground">{flashcards.length} {flashcards.length === 1 ? "flashcard adicionado" : "flashcards adicionados"}</p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={screen === "categories"} onOpenChange={(open) => !open && closeScreen()}>
        <DialogContent
          showCloseButton={false}
          className="!fixed !inset-0 !left-0 !top-0 !h-[100dvh] !max-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 !gap-0 !rounded-none !border-0 !p-0 flex flex-col overflow-hidden sm:!max-w-none"
        >
          <DialogHeader className="shrink-0 border-b border-border px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-left">
            <div className="flex items-center gap-3">
              <Button type="button" variant="ghost" size="icon" aria-label="Voltar para início" onClick={closeScreen}><ArrowLeft aria-hidden="true" /></Button>
              <div><DialogTitle>Adicionar de uma categoria</DialogTitle><DialogDescription className="mt-1">Escolha uma categoria criada para adicionar seus flashcards.</DialogDescription></div>
            </div>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {customCategories.length > 0 ? (
              <div className="flex flex-col gap-2">
                {customCategories.map((category) => (
                  <Button key={category.id} type="button" variant="outline" className="h-auto min-h-14 justify-between gap-3 py-3 text-left" onClick={() => { onAddCategory(category.cards); closeScreen() }}>
                    <span className="min-w-0 truncate">{category.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{category.cards.length} {category.cards.length === 1 ? "hanzi" : "hanzis"}</span>
                  </Button>
                ))}
              </div>
            ) : (
              <div className="flex min-h-52 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border p-6 text-center">
                <FolderOpen aria-hidden="true" className="size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Você ainda não criou categorias.</p>
                <Button type="button" variant="outline" onClick={() => { closeScreen(); onOpenCatalog() }}><Library aria-hidden="true" data-icon="inline-start" />Criar categoria</Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
