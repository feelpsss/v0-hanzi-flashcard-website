"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PinyinToneInput } from "@/components/pinyin-tone-input"
import { Moon, Sun, BookOpen, Plus, Play, Download, Upload, Library, Trash2, FileText, Search, LoaderCircle, FolderOpen, FolderPlus, X } from "lucide-react"
import type { HanziCharacterSearchResult } from "@/lib/hanzi-character"
import { StudyMode } from "@/components/study-mode"
import { ResultsScreen } from "@/components/results-screen"
import { HanziCatalog } from "@/components/hanzi-catalog"
import { MobileHomeActions } from "@/components/mobile-home-actions"

export default function HomePage() {
  const [darkMode, setDarkMode] = useState(false)
  const [studyMode, setStudyMode] = useState<"reading" | "writing" | null>(null)
  const [view, setView] = useState<"home" | "study" | "results" | "catalog">("home")
  const [flashcards, setFlashcards] = useState<any[]>([])
  const [hanziSearchQuery, setHanziSearchQuery] = useState("")
  const [hanziSearchResults, setHanziSearchResults] = useState<HanziCharacterSearchResult[]>([])
  const [selectedSearchResultIndex, setSelectedSearchResultIndex] = useState(-1)
  const [isSearchingHanzi, setIsSearchingHanzi] = useState(false)
  const [hasSearchedHanzi, setHasSearchedHanzi] = useState(false)
  const [hanziSearchError, setHanziSearchError] = useState("")
  const [hasMoreHanziSearchResults, setHasMoreHanziSearchResults] = useState(false)
  const [isHanziSearchDropdownOpen, setIsHanziSearchDropdownOpen] = useState(false)
  const [addSource, setAddSource] = useState<"library" | "category" | null>(null)
  const homeSearchDropdownRef = useRef<HTMLDivElement>(null)
  const homeSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const homeSearchControllerRef = useRef<AbortController | null>(null)
  const homeSearchRequestRef = useRef(0)
  const [customCategories, setCustomCategories] = useState<{ id: string; name: string; cards: any[] }[]>([])
  const [isCreatingFlashcardCategory, setIsCreatingFlashcardCategory] = useState(false)
  const [flashcardCategoryName, setFlashcardCategoryName] = useState("")
  const [studyingErrors, setStudyingErrors] = useState(false)
  const [studyResults, setStudyResults] = useState<any>(null)
  const [showImportModal, setShowImportModal] = useState(false)
  const [pendingImportFile, setPendingImportFile] = useState<File | null>(null)
  const [showClearAllModal, setShowClearAllModal] = useState(false)

  useEffect(() => {
    const savedDarkMode = localStorage.getItem("darkMode") === "true"
    setDarkMode(savedDarkMode)
    const savedStudyMode = localStorage.getItem("studyMode")
    if (savedStudyMode === "reading" || savedStudyMode === "writing") {
      setStudyMode(savedStudyMode)
    }
    if (savedDarkMode) {
      document.documentElement.classList.add("dark")
    }

    const savedCards = localStorage.getItem("hanziFlashcards")
    if (savedCards) {
      setFlashcards(JSON.parse(savedCards))
    }

    const savedCategories = localStorage.getItem("customHanziCategories")
    if (savedCategories) {
      try {
        const parsedCategories = JSON.parse(savedCategories)
        if (Array.isArray(parsedCategories)) {
          setCustomCategories(parsedCategories.filter((category) =>
            category && typeof category.id === "string" && typeof category.name === "string" && Array.isArray(category.cards),
          ))
        }
      } catch {
        setCustomCategories([])
      }
    }
  }, [])

  useEffect(() => () => {
    if (homeSearchTimerRef.current) clearTimeout(homeSearchTimerRef.current)
    homeSearchControllerRef.current?.abort()
  }, [])

  useEffect(() => {
    if (!isHanziSearchDropdownOpen) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!homeSearchDropdownRef.current?.contains(event.target as Node)) {
        setIsHanziSearchDropdownOpen(false)
      }
    }

    document.addEventListener("pointerdown", handlePointerDown)
    return () => document.removeEventListener("pointerdown", handlePointerDown)
  }, [isHanziSearchDropdownOpen])

  useEffect(() => {
    if (selectedSearchResultIndex < 0) return
    document.getElementById(`home-hanzi-search-result-${selectedSearchResultIndex}`)?.scrollIntoView({ block: "nearest" })
  }, [selectedSearchResultIndex])

  const toggleDarkMode = () => {
    const newDarkMode = !darkMode
    setDarkMode(newDarkMode)
    localStorage.setItem("darkMode", String(newDarkMode))
    if (newDarkMode) {
      document.documentElement.classList.add("dark")
    } else {
      document.documentElement.classList.remove("dark")
    }
  }

  const handleSaveFlashcards = (cards: any[]) => {
    setFlashcards(cards)
    localStorage.setItem("hanziFlashcards", JSON.stringify(cards))
  }

  const handleStudyComplete = (results: any) => {
    setStudyResults(results)
    setView("results")
  }

  const refreshCustomCategories = () => {
    try {
      const saved = localStorage.getItem("customHanziCategories")
      const parsed = saved ? JSON.parse(saved) : []
      setCustomCategories(Array.isArray(parsed) ? parsed : [])
    } catch {
      setCustomCategories([])
    }
  }

  const handleCreateFlashcardCategory = () => {
    const name = flashcardCategoryName.trim()
    if (!name || flashcards.length === 0) return

    const normalizedName = name.toLocaleLowerCase()
    if (customCategories.some((category) => category.name.trim().toLocaleLowerCase() === normalizedName)) return

    const updatedCategories = [
      ...customCategories,
      { id: `cat-${Date.now()}`, name, cards: flashcards.map((card) => ({ ...card })) },
    ]
    localStorage.setItem("customHanziCategories", JSON.stringify(updatedCategories))
    setCustomCategories(updatedCategories)
    setFlashcardCategoryName("")
    setIsCreatingFlashcardCategory(false)
  }

  const sessionFlashcards = flashcards

  const handleExport = () => {
    const dataStr = JSON.stringify({ flashcards, darkMode, studyMode }, null, 2)
    const dataUri = "data:application/json;charset=utf-8," + encodeURIComponent(dataStr)
    const exportFileDefaultName = "hanzi-flashcards.json"
    const linkElement = document.createElement("a")
    linkElement.setAttribute("href", dataUri)
    linkElement.setAttribute("download", exportFileDefaultName)
    linkElement.click()
  }

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      if (flashcards.length > 0) {
        setPendingImportFile(file)
        setShowImportModal(true)
      } else {
        processImport(file)
      }
    }
    event.target.value = ""
  }

  const processImport = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string)
        if (data.flashcards) {
          setFlashcards(data.flashcards)
          localStorage.setItem("hanziFlashcards", JSON.stringify(data.flashcards))
        }
        if (data.darkMode !== undefined) {
          setDarkMode(data.darkMode)
          localStorage.setItem("darkMode", String(data.darkMode))
          if (data.darkMode) {
            document.documentElement.classList.add("dark")
          } else {
            document.documentElement.classList.remove("dark")
          }
        }
        if (data.studyMode === "reading" || data.studyMode === "writing") {
          setStudyMode(data.studyMode)
          localStorage.setItem("studyMode", data.studyMode)
        }
      } catch (error) {
        alert("Erro ao importar arquivo")
      }
    }
    reader.readAsText(file)
  }

  const confirmImport = () => {
    if (pendingImportFile) {
      processImport(pendingImportFile)
      setPendingImportFile(null)
    }
    setShowImportModal(false)
  }

  const cancelImport = () => {
    setPendingImportFile(null)
    setShowImportModal(false)
  }

  const handleStudyModeChange = (mode: "reading" | "writing") => {
    setStudyMode(mode)
    localStorage.setItem("studyMode", mode)
  }

  const handleClearAll = () => {
    setShowClearAllModal(true)
  }

  const confirmClearAll = () => {
    setFlashcards([])
    localStorage.setItem("hanziFlashcards", JSON.stringify([]))
    setShowClearAllModal(false)
  }

  const cancelClearAll = () => {
    setShowClearAllModal(false)
  }

  const handleAddFromCatalog = (hanzis: any[], keepJourneyOpen = false) => {
    const existingHanzis = new Set(flashcards.map((card) => card.hanzi))
    const uniqueNewCards = hanzis.filter((card) => !existingHanzis.has(card.hanzi))

    if (uniqueNewCards.length === 0) {
      alert("Todos os caracteres selecionados já foram adicionados!")
      return
    }

    if (uniqueNewCards.length < hanzis.length) {
      alert(`${hanzis.length - uniqueNewCards.length} caractere(s) duplicado(s) foram ignorados.`)
    }

    const newCards = [...flashcards, ...uniqueNewCards]
    handleSaveFlashcards(newCards)
    if (!keepJourneyOpen) setView("home")
  }

  const handleRemoveCardByHanzi = (hanzi: string) => {
    const newCards = flashcards.filter((card) => card.hanzi !== hanzi)
    handleSaveFlashcards(newCards)
  }

  const handleDeleteCard = (index: number) => {
    const newCards = flashcards.filter((_, i) => i !== index)
    handleSaveFlashcards(newCards)
  }

  const runHanziSearch = async (query: string, offset = 0, append = false) => {
    const requestId = ++homeSearchRequestRef.current
    homeSearchControllerRef.current?.abort()
    const controller = new AbortController()
    homeSearchControllerRef.current = controller
    setIsSearchingHanzi(true)
    setHanziSearchError("")

    try {
      const response = await fetch(
        `/api/hanzi/search?q=${encodeURIComponent(query)}&limit=50&offset=${offset}`,
        { signal: controller.signal },
      )
      if (!response.ok) throw new Error("Não foi possível pesquisar agora.")
      const data = await response.json()
      if (requestId !== homeSearchRequestRef.current) return
      const results: HanziCharacterSearchResult[] = Array.isArray(data.results) ? data.results : []
      setHanziSearchResults((current) => append ? [...current, ...results] : results)
      setSelectedSearchResultIndex((current) => {
        if (append && current >= 0) return current
        const firstAvailableIndex = results.findIndex((result) =>
          !flashcards.some((card) => card.hanzi === result.character),
        )
        return firstAvailableIndex < 0 ? -1 : (append ? offset : 0) + firstAvailableIndex
      })
      setHasMoreHanziSearchResults(Boolean(data.hasMore))
      setHasSearchedHanzi(true)
    } catch {
      if (!controller.signal.aborted && requestId === homeSearchRequestRef.current) {
        setHanziSearchError("Não foi possível pesquisar agora. Tente novamente.")
        if (!append) {
          setHanziSearchResults([])
          setHasMoreHanziSearchResults(false)
        }
        setHasSearchedHanzi(true)
      }
    } finally {
      if (requestId === homeSearchRequestRef.current) setIsSearchingHanzi(false)
    }
  }

  const handleHanziSearchChange = (query: string) => {
    setHanziSearchQuery(query)
    if (homeSearchTimerRef.current) clearTimeout(homeSearchTimerRef.current)
    homeSearchControllerRef.current?.abort()
    homeSearchRequestRef.current += 1
    setHanziSearchError("")
    setHanziSearchResults([])
    setSelectedSearchResultIndex(-1)
    setHasMoreHanziSearchResults(false)
    setHasSearchedHanzi(false)

    const trimmedQuery = query.trim()
    if (!trimmedQuery) {
      setIsSearchingHanzi(false)
      return
    }

    setIsSearchingHanzi(true)
    homeSearchTimerRef.current = setTimeout(() => {
      void runHanziSearch(trimmedQuery)
    }, 140)
  }

  const loadMoreHanziSearchResults = () => {
    if (!isSearchingHanzi && hasMoreHanziSearchResults) {
      void runHanziSearch(hanziSearchQuery.trim(), hanziSearchResults.length, true)
    }
  }

  const handleAddSearchResult = (result: HanziCharacterSearchResult) => {
    if (flashcards.some((card) => card.hanzi === result.character)) return

    handleSaveFlashcards([
      ...flashcards,
      {
        hanzi: result.character,
        pinyin: result.pinyin?.join(", ") ?? "",
        meaning: result.meanings?.join("; ") ?? "",
      },
    ])
  }

  const handleHomeSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === "Escape") {
      setIsHanziSearchDropdownOpen(false)
      return
    }

    const resultIdPrefix = event.currentTarget.dataset.searchSurface === "mobile"
      ? "mobile-home-hanzi-search-result"
      : "home-hanzi-search-result"
    const directions: Record<string, { x: number; y: number }> = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
    }
    const direction = directions[event.key]

    if (direction) {
      const currentOption = document.getElementById(`${resultIdPrefix}-${selectedSearchResultIndex}`)
      const availableIndexes = hanziSearchResults.reduce<number[]>((indexes, result, index) => {
        if (!flashcards.some((card) => card.hanzi === result.character)) indexes.push(index)
        return indexes
      }, [])
      if (!currentOption || availableIndexes.length === 0) return

      event.preventDefault()
      const currentRect = currentOption.getBoundingClientRect()
      const currentCenterX = currentRect.left + currentRect.width / 2
      const currentCenterY = currentRect.top + currentRect.height / 2
      const nextOption = availableIndexes
        .filter((index) => index !== selectedSearchResultIndex)
        .map((index) => {
          const option = document.getElementById(`${resultIdPrefix}-${index}`)
          if (!option) return null

          const rect = option.getBoundingClientRect()
          const deltaX = rect.left + rect.width / 2 - currentCenterX
          const deltaY = rect.top + rect.height / 2 - currentCenterY
          const forwardDistance = deltaX * direction.x + deltaY * direction.y
          if (forwardDistance <= 0) return null

          const perpendicularDistance = Math.abs(deltaX * direction.y - deltaY * direction.x)
          return { index, score: forwardDistance + perpendicularDistance * 2 }
        })
        .filter((option): option is { index: number; score: number } => option !== null)
        .sort((first, second) => first.score - second.score)[0]

      if (nextOption) setSelectedSearchResultIndex(nextOption.index)
      return
    }

    if (event.key === "Enter") {
      const selectedResult = hanziSearchResults[selectedSearchResultIndex]
      if (!selectedResult || flashcards.some((card) => card.hanzi === selectedResult.character)) return

      event.preventDefault()
      handleAddSearchResult(selectedResult)
      handleHanziSearchChange("")
    }
  }

  if (view === "study" && studyMode !== null) {
    const cardsToStudy = studyingErrors && studyResults?.incorrect?.length > 0 ? studyResults.incorrect : sessionFlashcards

    return (
        <StudyMode
          flashcards={cardsToStudy}
          studyMode={studyMode}
          onComplete={handleStudyComplete}
        onBack={() => {
          setView("home")
          setStudyingErrors(false)
        }}
        darkMode={darkMode}
      />
    )
  }

  if (view === "results") {
    return (
      <ResultsScreen
        results={studyResults}
        onRestart={() => {
          setStudyingErrors(false)
          setView("study")
        }}
        onRestartErrors={() => {
          setStudyingErrors(true)
          setView("study")
        }}
        onHome={() => {
          setView("home")
          setStudyingErrors(false)
        }}
        darkMode={darkMode}
      />
    )
  }

  if (view === "catalog") {
    return (
      <HanziCatalog
        onAddCards={handleAddFromCatalog}
        onClose={() => {
          refreshCustomCategories()
          setView("home")
        }}
        existingFlashcards={flashcards}
        onRemoveCard={handleRemoveCardByHanzi}
      />
    )
  }

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors">
      <header className="border-b border-border">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="h-6 w-6" />
            <h1 className="text-2xl font-bold">Hanzi Flashcards</h1>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={toggleDarkMode} aria-label="Alternar modo escuro">
              {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto flex min-h-[calc(100dvh-4.25rem)] flex-col px-4 pt-8 md:min-h-0 md:py-12">
        <MobileHomeActions
          flashcards={flashcards}
          customCategories={customCategories}
          studyMode={studyMode}
          searchQuery={hanziSearchQuery}
          searchResults={hanziSearchResults}
          selectedResultIndex={selectedSearchResultIndex}
          isSearching={isSearchingHanzi}
          hasSearched={hasSearchedHanzi}
          searchError={hanziSearchError}
          hasMoreResults={hasMoreHanziSearchResults}
          isCreatingCategory={isCreatingFlashcardCategory}
          categoryName={flashcardCategoryName}
          onStudyModeChange={handleStudyModeChange}
          onStudy={() => setView("study")}
          onOpenCatalog={() => setView("catalog")}
          onAddCategory={(cards) => handleAddFromCatalog(cards, true)}
          onDeleteCard={handleDeleteCard}
          onExport={handleExport}
          onImport={() => document.getElementById("import-input")?.click()}
          onCreateCategory={handleCreateFlashcardCategory}
          onToggleCategoryForm={() => setIsCreatingFlashcardCategory(true)}
          onCancelCategory={() => {
            setIsCreatingFlashcardCategory(false)
            setFlashcardCategoryName("")
          }}
          onCategoryNameChange={setFlashcardCategoryName}
          onSearchChange={handleHanziSearchChange}
          onSearchKeyDown={handleHomeSearchKeyDown}
          onAddSearchResult={handleAddSearchResult}
          onLoadMoreResults={loadMoreHanziSearchResults}
        />
        <div className="hidden md:block">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.38fr)] lg:items-start">
          <div className="min-w-0">
            <div className="rounded-lg border border-border p-6">
            <div className="border-b border-border pb-5">
              <h3 className="text-xl font-semibold">Adicionar flashcards</h3>
            </div>

            <section className="flex flex-col gap-4 py-5" aria-label="Origem dos hanzis">
              <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Origem dos hanzis">
                <Button type="button" variant={addSource === "library" ? "default" : "outline"} className="h-auto justify-start py-3 text-left" onClick={() => setAddSource("library")}>
                  <Search aria-hidden="true" className="mr-2 h-4 w-4 shrink-0" />
                  <span><span className="block">Da biblioteca</span><span className="block text-xs font-normal opacity-80">Pesquise caractere, pinyin ou significado</span></span>
                </Button>
                <Button type="button" variant={addSource === "category" ? "default" : "outline"} className="h-auto justify-start py-3 text-left" onClick={() => setAddSource("category")}>
                  <FolderOpen aria-hidden="true" className="mr-2 h-4 w-4 shrink-0" />
                  <span><span className="block">De uma categoria</span><span className="block text-xs font-normal opacity-80">Adicione um conjunto de hanzis de uma vez</span></span>
                </Button>
              </div>
            </section>

            {addSource === "library" && <section className="flex flex-col gap-3 py-5" aria-labelledby="hanzi-search-title">
              <div>
                <h4 id="hanzi-search-title" className="font-semibold">Pesquisar na biblioteca</h4>
                <p className="mt-1 text-sm text-muted-foreground">Pesquise por caractere, pinyin ou significado enquanto digita.</p>
              </div>
              <div ref={homeSearchDropdownRef} className="relative">
                <label htmlFor="home-hanzi-search" className="sr-only">Pesquisar Hanzi, pinyin ou significado</label>
                <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <PinyinToneInput
                  id="home-hanzi-search"
                  trackNeutralToneForSearch
                  data-search-surface="desktop"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={isHanziSearchDropdownOpen && (isSearchingHanzi || hasSearchedHanzi || Boolean(hanziSearchError) || hanziSearchResults.length > 0 || hasMoreHanziSearchResults)}
                  aria-controls={isHanziSearchDropdownOpen && hanziSearchResults.length > 0 ? "home-hanzi-search-results" : undefined}
                  aria-activedescendant={selectedSearchResultIndex >= 0 ? `home-hanzi-search-result-${selectedSearchResultIndex}` : undefined}
                  value={hanziSearchQuery}
                  onValueChange={handleHanziSearchChange}
                  onFocus={() => setIsHanziSearchDropdownOpen(true)}
                  onKeyDown={handleHomeSearchKeyDown}
                  placeholder="Ex.: 水, shuǐ ou água"
                  className={hanziSearchQuery ? "pl-9 pr-10" : "pl-9"}
                />
                {hanziSearchQuery && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleHanziSearchChange("")}
                    aria-label="Limpar pesquisa e redefinir resultados"
                    className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                  >
                    <X aria-hidden="true" />
                  </Button>
                )}
                {isHanziSearchDropdownOpen && (isSearchingHanzi || hasSearchedHanzi || hanziSearchError || hanziSearchResults.length > 0 || hasMoreHanziSearchResults) && (
                  <div id="home-hanzi-search-popup" aria-live="polite" className="absolute left-0 right-0 top-full z-20 mt-2 flex max-h-[min(28rem,60vh)] flex-col gap-3 overflow-y-auto rounded-lg border border-border bg-background p-3 shadow-lg">
                {isSearchingHanzi && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" /> Buscando no catálogo completo...
                  </p>
                )}
                {hanziSearchError && <p className="text-sm text-destructive">{hanziSearchError}</p>}
                {hasSearchedHanzi && hanziSearchResults.length === 0 && !hanziSearchError && (
                  <p className="text-sm text-muted-foreground">Nenhum Hanzi encontrado para essa busca.</p>
                )}
                {hanziSearchResults.length > 0 && (
                  <ul
                    id="home-hanzi-search-results"
                    role="listbox"
                    aria-label="Resultados da pesquisa de Hanzi"
                    className="grid gap-2 pr-1 sm:grid-cols-2"
                  >
                    {hanziSearchResults.map((result, index) => {
                      const alreadyAdded = flashcards.some((card) => card.hanzi === result.character)
                      const isSelected = selectedSearchResultIndex === index
                      return (
                        <li key={result.character} role="presentation" className="min-w-0">
                          <Button
                            id={`home-hanzi-search-result-${index}`}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            tabIndex={-1}
                            variant={alreadyAdded ? "secondary" : "outline"}
                            disabled={alreadyAdded}
                            onClick={() => handleAddSearchResult(result)}
                            className={`h-auto w-full justify-between gap-3 p-3 text-left ${isSelected ? "border-primary bg-primary/10 ring-1 ring-primary/50" : ""}`}
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span lang="zh" className="text-3xl leading-none">{result.character}</span>
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-medium">{result.pinyin?.join(", ") || "Pinyin indisponível"}</span>
                                <span className="block truncate text-xs text-muted-foreground">{result.meanings?.join("; ") || "Significado indisponível"}</span>
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center text-xs">
                              {alreadyAdded ? "Adicionado" : <><Plus aria-hidden="true" className="mr-1 h-4 w-4" />Adicionar</>}
                            </span>
                          </Button>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {hasMoreHanziSearchResults && (
                  <Button type="button" variant="outline" size="sm" disabled={isSearchingHanzi} onClick={loadMoreHanziSearchResults}>
                    {isSearchingHanzi && hanziSearchResults.length > 0 && <LoaderCircle aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />}
                    Carregar mais resultados
                  </Button>
                )}
                  </div>
                )}
              </div>
            </section>}

            {addSource === "category" && (
              <section className="flex flex-col gap-3 py-5" aria-labelledby="predefined-categories-title">
                <div>
                  <h4 id="predefined-categories-title" className="font-semibold">Escolha uma categoria</h4>
                  <p className="mt-1 text-sm text-muted-foreground">Os caracteres já adicionados serão ignorados.</p>
                </div>
                {customCategories.length > 0 ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {customCategories.map((category) => (
                      <Button
                        key={category.id}
                        type="button"
                        variant="outline"
                        className="h-auto justify-between py-3"
                        onClick={() => handleAddFromCatalog(category.cards)}
                      >
                        <span>{category.name}</span>
                        <span className="text-xs text-muted-foreground">{category.cards.length} hanzis</span>
                      </Button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border p-4">
                    <p className="text-sm text-muted-foreground">Você ainda não criou categorias.</p>
                    <Button type="button" variant="outline" size="sm" onClick={() => setView("catalog")}>
                      <Library aria-hidden="true" className="mr-2 h-4 w-4" />
                      Criar categoria
                    </Button>
                  </div>
                )}
              </section>
            )}

          </div>

            <Button
              onClick={() => setView("catalog")}
              className="mt-4 h-24 w-full justify-start gap-4 text-left"
              variant="outline"
            >
              <Library className="h-7 w-7 shrink-0" />
              <span>
                <span className="block font-semibold">Biblioteca</span>
                <span className="block text-xs font-normal text-muted-foreground">Explore todos os Hanzis</span>
              </span>
            </Button>
          </div>

          <div className="flex flex-col gap-4">
            <section className="flex flex-col gap-4 rounded-lg border border-border p-4 lg:h-[calc(100vh-10rem)] lg:min-h-0" aria-labelledby="selected-flashcards-title">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 id="selected-flashcards-title" className="font-semibold">Flashcards adicionados</h3>
                  <p className="text-sm text-muted-foreground">{flashcards.length}{" "}{flashcards.length === 1 ? "hanzi" : "hanzis"} selecionados</p>
                </div>
                {flashcards.length > 0 && (
                  <Button variant="destructive" size="icon" onClick={handleClearAll} aria-label="Limpar todos os flashcards">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              {flashcards.length > 0 ? (
                <div aria-label="Prévia dos flashcards" className="flex min-h-0 flex-1 flex-wrap content-start gap-2 overflow-y-auto p-1">
                  {flashcards.map((card, index) => (
                    <div
                      key={`${card.hanzi}-${index}`}
                      className={`group relative flex h-12 min-w-12 max-w-24 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-card px-1 text-center leading-none transition-shadow hover:shadow-md ${card.hanzi.length === 1 ? "text-2xl" : "text-lg"}`}
                      title={card.hanzi}
                    >
                      <span className="truncate">{card.hanzi}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCard(index)}
                        className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground shadow-md transition-transform hover:scale-110 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
                        aria-label={`Remover ${card.hanzi}`}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-8 text-center text-muted-foreground">
                  <FileText className="h-9 w-9 opacity-50" aria-hidden="true" />
                  <p className="text-sm">Nenhum flashcard adicionado ainda</p>
                  <p className="text-xs">Pesquise um caractere para começar</p>
                </div>
              )}

              {isCreatingFlashcardCategory && (
                <div className="flex flex-col gap-3">
                  <div>
                    <label htmlFor="flashcard-category-name" className="text-sm font-medium">Nome da categoria</label>
                    <Input
                      id="flashcard-category-name"
                      value={flashcardCategoryName}
                      onChange={(event) => setFlashcardCategoryName(event.target.value)}
                      placeholder="Ex.: Vocabulário da semana"
                      className="mt-1.5"
                    />
                    {flashcardCategoryName.trim() && customCategories.some(
                      (category) => category.name.trim().toLocaleLowerCase() === flashcardCategoryName.trim().toLocaleLowerCase(),
                    ) && <p className="mt-1.5 text-sm text-destructive" role="alert">Já existe uma categoria com esse nome.</p>}
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => {
                      setIsCreatingFlashcardCategory(false)
                      setFlashcardCategoryName("")
                    }}>Cancelar</Button>
                    <Button
                      type="button"
                      disabled={!flashcardCategoryName.trim() || customCategories.some(
                        (category) => category.name.trim().toLocaleLowerCase() === flashcardCategoryName.trim().toLocaleLowerCase(),
                      )}
                      onClick={handleCreateFlashcardCategory}
                    >Salvar categoria</Button>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2 border-t border-border pt-3">
                {!isCreatingFlashcardCategory && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={flashcards.length === 0}
                    onClick={() => setIsCreatingFlashcardCategory(true)}
                    className="w-full justify-center"
                  >
                    <FolderPlus aria-hidden="true" className="mr-2 h-4 w-4" />Transformar em categoria
                  </Button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button onClick={handleExport} disabled={flashcards.length === 0} variant="outline" className="px-2">
                    <Download className="mr-2 h-4 w-4" />Exportar
                  </Button>
                  <Button onClick={() => document.getElementById("import-input")?.click()} variant="outline" className="px-2">
                    <Upload className="mr-2 h-4 w-4" />Importar
                  </Button>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-border pt-4" aria-labelledby="study-mode-title">
                <h3 id="study-mode-title" className="text-sm font-medium">Modo de estudo</h3>
                <div className="inline-flex w-full items-center rounded-lg border border-border bg-muted p-1" role="group" aria-label="Modo de estudo">
                  <button
                    type="button"
                    onClick={() => handleStudyModeChange("reading")}
                    className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${studyMode === "reading" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                    aria-pressed={studyMode === "reading"}
                  >
                    Leitura
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStudyModeChange("writing")}
                    className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${studyMode === "writing" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                    aria-pressed={studyMode === "writing"}
                  >
                    Escrita
                  </button>
                </div>
                <Button
                  onClick={() => setView("study")}
                  disabled={sessionFlashcards.length === 0 || studyMode === null}
                  className="h-20 flex flex-col gap-1 text-lg"
                >
                  <Play className="h-6 w-6" />
                  <span>Estudar</span>
                  <span className="text-xs">
                    {sessionFlashcards.length} {sessionFlashcards.length === 1 ? "card" : "cards"}
                  </span>
                </Button>
              </div>
            </section>
          </div>
        </div>
        </div>
      </main>
      <input id="import-input" type="file" accept=".json" onChange={handleImport} className="hidden" />

      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border-2 border-border rounded-xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-xl font-semibold mb-3">Confirmar Importação</h3>
            <p className="text-muted-foreground mb-2">
              Você já tem {flashcards.length} flashcard{flashcards.length !== 1 ? "s" : ""} selecionado
              {flashcards.length !== 1 ? "s" : ""}. Importar um arquivo irá sobrescrever todos os flashcards atuais.
            </p>
            <p className="text-sm text-destructive font-medium mb-6">Esta ação não pode ser desfeita.</p>
            <div className="flex gap-3">
              <Button onClick={cancelImport} variant="outline" className="flex-1 bg-transparent">
                Cancelar
              </Button>
              <Button onClick={confirmImport} variant="destructive" className="flex-1">
                Confirmar Importação
              </Button>
            </div>
          </div>
        </div>
      )}

      {showClearAllModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border-2 border-border rounded-xl p-8 max-w-md w-full shadow-2xl">
            <h3 className="text-2xl font-semibold mb-4">Limpar Todos os Flashcards</h3>
            <p className="text-muted-foreground mb-2">
              Tem certeza que deseja remover todos os {flashcards.length} flashcard{flashcards.length !== 1 ? "s" : ""}?
            </p>
            <p className="text-sm text-destructive font-medium mb-6">Esta ação não pode ser desfeita.</p>
            <div className="flex gap-3">
              <Button onClick={cancelClearAll} variant="outline" className="flex-1 bg-transparent">
                Cancelar
              </Button>
              <Button onClick={confirmClearAll} variant="destructive" className="flex-1">
                Confirmar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
