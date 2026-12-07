"use client"

import { useRef, useState } from "react"
import type { KeyboardEvent } from "react"
import { ArrowLeft, BookOpen, Check, Download, FolderPlus, Library, LoaderCircle, Plus, Search, Upload, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PinyinToneInput } from "@/components/pinyin-tone-input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CategoryHanziPicker } from "@/components/category-hanzi-picker"
import { ListHanziPicker } from "@/components/list-hanzi-picker"
import { FileHanziPicker } from "@/components/file-hanzi-picker"
import type { HanziCharacterSearchResult } from "@/lib/hanzi-character"
import type { Flashcard, FlashcardCategory, StudyMode, ReadingFormat } from "@/lib/flashcard"
import { StudySetup, studySetupError } from "@/components/study-setup"

type JourneySource = "library" | "categories" | "list" | "file"
type MobileHomeActionsProps = {
  flashcards: Flashcard[]
  customCategories: FlashcardCategory[]
  studyMode: StudyMode | null
  studyStep: 1 | 2
  onStudyStepChange: (step: 1 | 2) => void
  readingFormat: ReadingFormat
  onReadingFormatChange: (format: ReadingFormat) => void
  showMeaningPinyin: boolean
  onShowMeaningPinyinChange: (value: boolean) => void
  searchQuery: string
  searchResults: HanziCharacterSearchResult[]
  selectedResultIndex: number
  isSearching: boolean
  hasSearched: boolean
  searchError: string
  hasMoreResults: boolean
  isCreatingCategory: boolean
  categoryName: string
  onStudyModeChange: (mode: StudyMode) => void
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
  onLoadMoreResults: () => void
}

const searchResultId = (index: number) => `mobile-home-hanzi-search-result-${index}`
const sources: { id: JourneySource; label: string }[] = [
  { id: "library", label: "Biblioteca" },
  { id: "categories", label: "Categorias" },
  { id: "list", label: "Lista" },
  { id: "file", label: "Arquivo" },
]

export function MobileHomeActions({ flashcards, customCategories, studyMode, studyStep, onStudyStepChange, readingFormat, onReadingFormatChange, showMeaningPinyin, onShowMeaningPinyinChange, searchQuery, searchResults, selectedResultIndex, isSearching, hasSearched, searchError, hasMoreResults, isCreatingCategory, categoryName, onStudyModeChange, onStudy, onOpenCatalog, onAddCategory, onDeleteCard, onExport, onImport, onCreateCategory, onToggleCategoryForm, onCancelCategory, onCategoryNameChange, onSearchChange, onSearchKeyDown, onLoadMoreResults }: MobileHomeActionsProps) {
  const [open, setOpen] = useState(false)
  const [journeySource, setJourneySource] = useState<JourneySource>("library")
  const [reviewing, setReviewing] = useState(false)
  const [pendingCards, setPendingCards] = useState<Flashcard[]>([])
  const searchInputRef = useRef<HTMLInputElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const categoryNameExists = customCategories.some((category) => category.name.trim().toLocaleLowerCase() === categoryName.trim().toLocaleLowerCase())
  const allSelectedCards = [...flashcards, ...pendingCards]

  const openJourney = () => {
    setPendingCards([])
    setJourneySource("library")
    setReviewing(false)
    onSearchChange("")
    setOpen(true)
  }
  const closeJourney = () => {
    setOpen(false)
    setPendingCards([])
    setReviewing(false)
  }
  const selectCards = (cards: Flashcard[]) => {
    setPendingCards((current) => {
      const existing = new Set([...flashcards, ...current].map((card) => card.hanzi))
      return [...current, ...cards.filter((card) => {
        if (existing.has(card.hanzi)) return false
        existing.add(card.hanzi)
        return true
      })]
    })
  }
  const selectResult = (result: HanziCharacterSearchResult) => selectCards([{ hanzi: result.character, pinyin: result.pinyin?.join(", ") ?? "", meaning: result.meanings?.join("; ") ?? "" }])
  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === "Enter") {
      const result = searchResults[selectedResultIndex]
      if (result && !allSelectedCards.some((card) => card.hanzi === result.character)) {
        event.preventDefault()
        selectResult(result)
        onSearchChange("")
      }
      return
    }
    onSearchKeyDown(event)
  }

  return (
    <>
      <section className="mx-auto flex w-full max-w-xl flex-col gap-4 pb-6 md:hidden" aria-label="Ações principais">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Button type="button" variant="ghost" className="h-14 w-full justify-start gap-3 rounded-none px-4 text-left text-base" onClick={onOpenCatalog}><Library aria-hidden="true" className="size-5 text-primary" />Acessar biblioteca</Button>
        </div>
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4" aria-label="Preparação do estudo">
          <StudySetup cards={flashcards} step={flashcards.length ? studyStep : 1} onStepChange={onStudyStepChange} mode={studyMode} onModeChange={onStudyModeChange} format={readingFormat} onFormatChange={onReadingFormatChange} showPinyin={showMeaningPinyin} onShowPinyinChange={onShowMeaningPinyinChange} />
          {(studyStep === 1 || flashcards.length === 0) && <><div className="flex items-center justify-between gap-2">
            <h2 id="mobile-collection-title" className="flex items-center gap-2 font-semibold"><BookOpen aria-hidden="true" className="size-4 text-primary" />Seus flashcards</h2>
            <span className="text-sm text-muted-foreground">{flashcards.length} {flashcards.length === 1 ? "adicionado" : "adicionados"}</span>
          </div>
          {flashcards.length ? (
            <ul aria-label="Flashcards adicionados" className="flex flex-wrap gap-2">
              {flashcards.map((card, index) => <li key={`${card.hanzi}-${index}`} className="relative flex size-11 items-center justify-center rounded-md border border-border bg-background text-2xl"><span lang="zh" className="hanzi-display">{card.hanzi}</span><button type="button" onClick={() => onDeleteCard(index)} aria-label={`Remover ${card.hanzi}`} className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground">×</button></li>)}
            </ul>
          ) : <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">Adicione flashcards para vê-los aqui.</p>}
          {isCreatingCategory ? (
            <div className="flex flex-col gap-2"><label htmlFor="mobile-category-name" className="text-sm font-medium">Nome da categoria</label><Input id="mobile-category-name" value={categoryName} onChange={(event) => onCategoryNameChange(event.target.value)} placeholder="Ex.: Vocabulário da semana" />{categoryName.trim() && categoryNameExists && <p className="text-sm text-destructive" role="alert">Já existe uma categoria com esse nome.</p>}<div className="grid grid-cols-2 gap-2"><Button type="button" variant="outline" onClick={onCancelCategory}>Cancelar</Button><Button type="button" disabled={!categoryName.trim() || categoryNameExists || flashcards.length === 0} onClick={onCreateCategory}>Salvar categoria</Button></div></div>
          ) : (
            <div className="grid grid-cols-3 gap-2"><Button type="button" variant="outline" size="sm" className="h-auto min-h-12 flex-col gap-1 px-1 py-2 text-xs" disabled={flashcards.length === 0} onClick={onExport}><Download aria-hidden="true" />Exportar</Button><Button type="button" variant="outline" size="sm" className="h-auto min-h-12 flex-col gap-1 px-1 py-2 text-xs" onClick={onImport}><Upload aria-hidden="true" />Importar</Button><Button type="button" variant="outline" size="sm" className="h-auto min-h-12 flex-col gap-1 px-1 py-2 text-xs" disabled={flashcards.length === 0} onClick={onToggleCategoryForm}><FolderPlus aria-hidden="true" />Categoria</Button></div>
          )}
          <Button type="button" disabled={flashcards.length === 0} onClick={() => onStudyStepChange(2)}>Continuar</Button></>}
        </section>
        {studyStep === 2 && studySetupError(flashcards, studyMode, readingFormat) && <p className="text-sm text-destructive" role="alert">{studySetupError(flashcards, studyMode, readingFormat)}</p>}
      </section>
      <footer className="sticky bottom-0 z-40 -mx-4 mt-auto border-t border-border bg-background/95 px-4 pt-3 backdrop-blur md:hidden" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex w-full max-w-xl flex-col gap-2">
          {flashcards.length === 0 ? (
            <Button type="button" className="h-11 w-full" onClick={openJourney}><Plus aria-hidden="true" data-icon="inline-start" />Adicionar flashcards</Button>
          ) : (
            <>
              {studyStep === 1 && <Button type="button" variant="outline" className="h-11 w-full" onClick={openJourney}><Plus aria-hidden="true" data-icon="inline-start" />Adicionar mais flashcards</Button>}
              {studyStep === 2 && <Button type="button" className="h-11 w-full" disabled={studyMode === null || !!studySetupError(flashcards, studyMode, readingFormat)} onClick={onStudy}><BookOpen aria-hidden="true" data-icon="inline-start" />Estudar <span className="text-xs opacity-80">{flashcards.length}</span></Button>}
            </>
          )}
        </div>
      </footer>

      <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) closeJourney() }}>
        <DialogContent showCloseButton={false} onOpenAutoFocus={(event) => event.preventDefault()} className="!fixed !inset-0 !left-0 !top-0 !h-[100dvh] !max-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 !gap-0 !rounded-none !border-0 !p-0 flex flex-col overflow-hidden sm:!max-w-none">
          <DialogHeader className="shrink-0 border-b border-border px-4 pb-4 pt-[max(1.5rem,env(safe-area-inset-top))] text-left">
            <div className="flex items-center gap-3"><Button type="button" variant="ghost" size="icon" aria-label={reviewing ? "Voltar para seleção" : "Voltar para início"} onClick={() => reviewing ? setReviewing(false) : closeJourney()}><ArrowLeft aria-hidden="true" /></Button><div className="min-w-0"><DialogTitle>{reviewing ? "Revisar seleção" : "Adicionar flashcards"}</DialogTitle><DialogDescription className="mt-1">{reviewing ? "Confira os hanzis antes de adicionar." : "Escolha os hanzis que quer estudar."}</DialogDescription></div></div>
          </DialogHeader>
          <div ref={contentRef} data-journey-scroll className="min-h-0 flex-1 overflow-y-auto p-4">
            {reviewing ? (
              <section className="flex flex-col gap-4" aria-label="Hanzis selecionados"><div><h2 className="font-semibold">{pendingCards.length} {pendingCards.length === 1 ? "hanzi selecionado" : "hanzis selecionados"}</h2><p className="mt-1 text-sm text-muted-foreground">Remova os que não deseja adicionar.</p></div><ul className="grid grid-cols-2 gap-2" aria-label="Revisar hanzis selecionados">{pendingCards.map((card) => <li key={card.hanzi} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"><span className="flex min-w-0 items-center gap-2"><span lang="zh" className="hanzi-display text-2xl">{card.hanzi}</span><span className="truncate text-sm text-muted-foreground">{card.pinyin}</span></span><Button type="button" variant="ghost" size="icon" aria-label={`Remover ${card.hanzi} da seleção`} onClick={() => setPendingCards((current) => current.filter((item) => item.hanzi !== card.hanzi))}><X aria-hidden="true" /></Button></li>)}</ul>{pendingCards.length === 0 && <p className="text-sm text-muted-foreground">Nenhum hanzi selecionado. Volte para escolher outros.</p>}</section>
            ) : journeySource === "library" ? (
              <div className="flex flex-col gap-4"><div><h2 className="font-semibold">Pesquisar na biblioteca</h2><p className="mt-1 text-sm text-muted-foreground">Busque por hanzi, pinyin ou significado.</p></div><div className="relative"><label htmlFor="mobile-home-hanzi-search" className="sr-only">Pesquisar Hanzi, pinyin ou significado</label><Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><PinyinToneInput ref={searchInputRef} trackNeutralToneForSearch id="mobile-home-hanzi-search" data-search-surface="mobile" role="combobox" aria-autocomplete="list" aria-expanded={searchResults.length > 0} aria-controls={searchResults.length > 0 ? "mobile-home-hanzi-search-results" : undefined} aria-activedescendant={selectedResultIndex >= 0 ? searchResultId(selectedResultIndex) : undefined} autoComplete="off" inputMode="search" placeholder="Ex.: 水, shui ou água" value={searchQuery} onValueChange={onSearchChange} onKeyDown={handleSearchKeyDown} className={`h-12 pl-10 ${searchQuery ? "pr-10" : ""}`} />{searchQuery && <Button type="button" variant="ghost" size="icon" onClick={() => onSearchChange("")} aria-label="Limpar pesquisa" className="absolute right-1 top-1/2 size-8 -translate-y-1/2"><X aria-hidden="true" /></Button>}</div><div aria-live="polite">{isSearching && <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Buscando na biblioteca...</p>}{searchError && <p className="py-3 text-sm text-destructive">{searchError}</p>}{hasSearched && searchResults.length === 0 && !searchError && <p className="py-3 text-sm text-muted-foreground">Nenhum hanzi encontrado para essa busca.</p>}{searchResults.length > 0 && <ul id="mobile-home-hanzi-search-results" role="listbox" aria-label="Resultados da pesquisa de Hanzi" className="grid grid-cols-2 gap-2">{searchResults.map((result, index) => { const alreadyAdded = allSelectedCards.some((card) => card.hanzi === result.character); const selected = selectedResultIndex === index; return <li key={result.character} role="presentation" className="min-w-0"><button id={searchResultId(index)} type="button" role="option" aria-selected={selected} aria-label={alreadyAdded ? `${result.character} já selecionado ou adicionado` : `Selecionar ${result.character}`} tabIndex={-1} disabled={alreadyAdded} onClick={() => selectResult(result)} className={`flex min-h-16 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-left text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 ${selected ? "border-primary bg-primary/10 ring-1 ring-primary/50" : ""}`}><span className="flex min-w-0 items-center gap-2"><span lang="zh" className="hanzi-display text-2xl leading-none">{result.character}</span><span className="truncate text-sm text-muted-foreground">{result.pinyin?.join(", ")}</span></span>{alreadyAdded ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Plus aria-hidden="true" className="size-4 shrink-0" />}</button></li> })}</ul>}{hasMoreResults && <Button type="button" variant="outline" className="mt-3 w-full" disabled={isSearching} onClick={onLoadMoreResults}>Carregar mais resultados</Button>}</div></div>
            ) : journeySource === "categories" ? <CategoryHanziPicker mobile categories={customCategories} flashcards={allSelectedCards} onAddCards={selectCards} onCreateCategory={() => { closeJourney(); onOpenCatalog() }} /> : journeySource === "list" ? <ListHanziPicker mobile flashcards={allSelectedCards} onAddCards={selectCards} /> : <FileHanziPicker mobile flashcards={allSelectedCards} onAddCards={selectCards} />}
          </div>
          <div className="shrink-0 border-t border-border bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {!reviewing && <div className="mb-3 grid grid-cols-4 gap-1 rounded-lg border border-border bg-muted p-1" role="group" aria-label="Origem dos hanzis">{sources.map((source) => <button key={source.id} type="button" aria-pressed={journeySource === source.id} onClick={() => { setJourneySource(source.id); contentRef.current?.scrollTo({ top: 0 }) }} className={`min-h-11 min-w-0 rounded-md px-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${journeySource === source.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>{source.label}</button>)}</div>}
            {reviewing ? <div className="flex flex-col gap-2"><Button type="button" variant="outline" className="h-12 w-full" onClick={() => setReviewing(false)}>Adicionar outros</Button><Button type="button" className="h-12 w-full" disabled={pendingCards.length === 0} onClick={() => { onAddCategory(pendingCards); closeJourney() }}>Adicionar {pendingCards.length} {pendingCards.length === 1 ? "hanzi" : "hanzis"}</Button></div> : <Button type="button" className="h-12 w-full" disabled={pendingCards.length === 0} onClick={() => { contentRef.current?.scrollTo({ top: 0 }); setReviewing(true) }}>Revisar seleção ({pendingCards.length})</Button>}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
