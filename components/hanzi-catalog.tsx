"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import type { DragEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PinyinToneInput } from "@/components/pinyin-tone-input"
import { Badge } from "@/components/ui/badge"
import { HanziStrokeOrder } from "@/components/hanzi-stroke-order"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, ChevronDown, Search, Plus, Check, X, FolderPlus, Trash2 } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { Toaster } from "@/components/ui/sonner"
import { HANZI_CATALOG_REFERENCES, HSK_LEVELS } from "@/lib/hanzi-data"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import type { HanziCharacterSearchResult } from "@/lib/hanzi-character"
import type { Flashcard, FlashcardCategory } from "@/lib/flashcard"

interface HanziCatalogProps {
  flashcards?: Flashcard[]
  onAddCards: (cards: Flashcard[]) => void
  onClose: () => void
  existingFlashcards: Flashcard[]
  onRemoveCard?: (hanzi: string) => void
  onRemoveFlashcard?: (hanzi: string) => void
}

export function HanziCatalog({
  flashcards = [],
  onAddCards,
  onClose,
  existingFlashcards,
  onRemoveCard,
}: HanziCatalogProps) {
  const [selectedCards, setSelectedCards] = useState<Flashcard[]>([])
  const [shiftSelectedCards, setShiftSelectedCards] = useState<Flashcard[]>([])
  const [hanziCatalog, setHanziCatalog] = useState<Record<string, Flashcard[]>>({})
  const [searchTerm, setSearchTerm] = useState("")
  const [activeTab, setActiveTab] = useState("all")
  const [primaryView, setPrimaryView] = useState<"library" | "categories">("library")
  const [selectedHSKs, setSelectedHSKs] = useState<string[]>([])
  const [selectedCategoryFilters, setSelectedCategoryFilters] = useState<string[]>([])
  const [categoryScope, setCategoryScope] = useState<"all" | "preset" | "custom">("all")
  const isCategoryDetail = primaryView === "categories" && (activeTab.startsWith("custom-") || activeTab.startsWith("preset-"))

  const [customCategories, setCustomCategories] = useState<
    FlashcardCategory[]
  >([])
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState("")
  const [customCategorySearch, setCustomCategorySearch] = useState<Record<string, string>>({})
  const [customCategorySelectedIndex, setCustomCategorySelectedIndex] = useState<Record<string, number>>({})
  const customCategorySearchInputRefs = useRef(new Map<string, HTMLInputElement>())
  const [categoryToDelete, setCategoryToDelete] = useState<{ id: string; name: string } | null>(null)
  const [broadResults, setBroadResults] = useState<HanziCharacterSearchResult[]>([])
  const [broadSearchLoading, setBroadSearchLoading] = useState(true)
  const [broadSearchError, setBroadSearchError] = useState(false)
  const [broadSearchHasMore, setBroadSearchHasMore] = useState(false)
  const broadSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const broadSearchControllerRef = useRef<AbortController | null>(null)
  const broadSearchRequestRef = useRef(0)
  const [selectedBroadHanzi, setSelectedBroadHanzi] = useState<HanziCharacterSearchResult | null>(null)
  const [customCategorySearchResults, setCustomCategorySearchResults] = useState<Record<string, HanziCharacterSearchResult[]>>({})
  const [customCategorySearchLoading, setCustomCategorySearchLoading] = useState<Record<string, boolean>>({})
  const [customCategorySearchError, setCustomCategorySearchError] = useState<Record<string, boolean>>({})
  const [customCategorySearchHasMore, setCustomCategorySearchHasMore] = useState<Record<string, boolean>>({})
  const customSearchTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const customSearchControllersRef = useRef(new Map<string, AbortController>())
  const customSearchRequestsRef = useRef(new Map<string, number>())
  const [dragOverCategoryId, setDragOverCategoryId] = useState<string | null>(null)
  const [dragOverCart, setDragOverCart] = useState(false)
  const [draggingCards, setDraggingCards] = useState(false)
  const draggingCardsRef = useRef(false)
  const selectionBoxRef = useRef<HTMLDivElement>(null)
  const selectionGesture = useRef<{
    x: number
    y: number
    pointerId: number
    active: boolean
    initial: Map<string, Flashcard>
    selected: Map<string, Flashcard>
    items: { element: HTMLElement; card: Flashcard; left: number; top: number; right: number; bottom: number; highlighted: boolean }[]
    frame: number | null
    currentX: number
    currentY: number
  } | null>(null)
  const suppressSelectionClick = useRef(false)

  const updateSelectionPreview = () => {
    const gesture = selectionGesture.current
    if (!gesture?.active) return
    gesture.frame = null
    const left = Math.min(gesture.x, gesture.currentX)
    const top = Math.min(gesture.y, gesture.currentY)
    const right = Math.max(gesture.x, gesture.currentX)
    const bottom = Math.max(gesture.y, gesture.currentY)
    const box = selectionBoxRef.current
    if (box) {
      box.style.display = "block"
      box.style.left = `${left - window.scrollX}px`
      box.style.top = `${top - window.scrollY}px`
      box.style.width = `${right - left}px`
      box.style.height = `${bottom - top}px`
    }
    const selected = new Map(gesture.initial)
    for (const item of gesture.items) {
      const intersects = item.right >= left && item.left <= right && item.bottom >= top && item.top <= bottom
      if (intersects) selected.set(item.card.hanzi, item.card)
      const highlight = intersects && !gesture.initial.has(item.card.hanzi)
      if (highlight !== item.highlighted) {
        item.element.classList.toggle("border-amber-500", highlight)
        item.element.classList.toggle("ring-2", highlight)
        item.element.classList.toggle("ring-amber-500/30", highlight)
        item.highlighted = highlight
      }
    }
    gesture.selected = selected
  }

  const finishSelection = (commit: boolean) => {
    const gesture = selectionGesture.current
    if (!gesture) return
    if (gesture.frame !== null) cancelAnimationFrame(gesture.frame)
    if (gesture.active && commit) updateSelectionPreview()
    for (const item of gesture.items) {
      if (item.highlighted) item.element.classList.remove("border-amber-500", "ring-2", "ring-amber-500/30")
    }
    if (selectionBoxRef.current) selectionBoxRef.current.style.display = "none"
    if (gesture.active && commit) {
      setShiftSelectedCards(Array.from(gesture.selected.values()))
      suppressSelectionClick.current = true
      window.setTimeout(() => { suppressSelectionClick.current = false }, 0)
    }
    selectionGesture.current = null
  }

  const selectionHandlers = {
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== "mouse" || event.button !== 0 || event.shiftKey) return
      const target = event.target as HTMLElement
      if (target.closest("aside, footer, [role='dialog'], input, textarea, select, a, [contenteditable='true']")) return
      const article = target.closest<HTMLElement>("[data-selection-hanzi]")
      const hanzi = article?.dataset.selectionHanzi
      if (hanzi && (shiftSelectedCards.some((card) => card.hanzi === hanzi) || selectedCards.some((card) => card.hanzi === hanzi))) return
      if (target.closest("button") && !article) return
      const initial = new Map(shiftSelectedCards.map((card) => [card.hanzi, card]))
      selectionGesture.current = { x: event.pageX, y: event.pageY, pointerId: event.pointerId, initial, selected: initial, items: [], active: false, frame: null, currentX: event.pageX, currentY: event.pageY }
    },
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
      const gesture = selectionGesture.current
      if (!gesture || gesture.pointerId !== event.pointerId) return
      if (!gesture.active && Math.hypot(event.pageX - gesture.x, event.pageY - gesture.y) < 6) return
      if (!gesture.active) {
        gesture.active = true
        event.currentTarget.setPointerCapture(event.pointerId)
        window.getSelection()?.removeAllRanges()
        const cards = new Map<string, Flashcard>()
        Object.values(hanziCatalog).flat().forEach((card) => cards.set(card.hanzi, card))
        broadResults.forEach((entry) => cards.set(entry.character, { hanzi: entry.character, pinyin: entry.pinyin.join(", "), meaning: entry.meanings.join("; ") }))
        const alreadyAdded = new Set((onRemoveCard ? existingFlashcards : flashcards).map((card) => card.hanzi))
        event.currentTarget.querySelectorAll<HTMLElement>("[data-selection-hanzi]").forEach((element) => {
          const card = cards.get(element.dataset.selectionHanzi ?? "")
          const rect = element.getBoundingClientRect()
          if (!card || alreadyAdded.has(card.hanzi) || !rect.width || !rect.height) return
          gesture.items.push({ element, card, left: rect.left + window.scrollX, top: rect.top + window.scrollY, right: rect.right + window.scrollX, bottom: rect.bottom + window.scrollY, highlighted: false })
        })
      }
      event.preventDefault()
      gesture.currentX = event.pageX
      gesture.currentY = event.pageY
      if (gesture.frame === null) gesture.frame = requestAnimationFrame(updateSelectionPreview)
    },
    onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => {
      const gesture = selectionGesture.current
      if (!gesture || gesture.pointerId !== event.pointerId) return
      gesture.currentX = event.pageX
      gesture.currentY = event.pageY
      finishSelection(true)
    },
    onPointerCancel: () => finishSelection(false),
    onClickCapture: (event: React.MouseEvent<HTMLDivElement>) => {
      if (suppressSelectionClick.current) {
        event.preventDefault()
        event.stopPropagation()
        suppressSelectionClick.current = false
      }
    },
  }

  useEffect(() => {
    const controller = new AbortController()
    void runBroadSearch("")

    const initializeCatalog = async () => {
      try {
        const characters = [...new Set(Object.values(HANZI_CATALOG_REFERENCES).flat())]
        const response = await fetch("/api/hanzi/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ characters }),
          signal: controller.signal,
        })
        if (!response.ok) throw new Error("Catalog request failed")
        const payload = (await response.json()) as { characters: { character: string; pinyin: string[]; meanings: string[] }[] }
        if (controller.signal.aborted) return

        const cardsByCharacter = new Map(payload.characters.map((entry) => [entry.character, {
          hanzi: entry.character,
          pinyin: entry.pinyin.join(", "),
          meaning: entry.meanings.join("; "),
        }]))
        const catalog = Object.fromEntries(
          Object.entries(HANZI_CATALOG_REFERENCES).map(([category, refs]) => [
            category,
            refs.map((character) => cardsByCharacter.get(character) ?? { hanzi: character, pinyin: "", meaning: "" }),
          ]),
        )
        setHanziCatalog(catalog)

        let savedCategories: FlashcardCategory[] = []
        const saved = localStorage.getItem("customHanziCategories")
        if (saved) {
          try {
            const parsed = JSON.parse(saved)
            if (Array.isArray(parsed)) savedCategories = parsed
          } catch {
            // ignore corrupted data
          }
        }

        const knownCards = new Map<string, Flashcard>()
        Object.values(catalog).flat().forEach((card: Flashcard) => {
          if (!knownCards.has(card.hanzi)) knownCards.set(card.hanzi, card)
        })
        savedCategories = savedCategories.map((category) => {
          const normalizedCards = new Map<string, Flashcard>()
          category.cards.forEach((card: Flashcard) => {
            if (typeof card?.hanzi !== "string") return
            card.hanzi.split("").filter((character: string) => /\p{Script=Han}/u.test(character)).forEach((character: string) => {
              if (!normalizedCards.has(character)) {
                normalizedCards.set(character, knownCards.get(character) ?? {
                  hanzi: character,
                  pinyin: card.hanzi === character ? card.pinyin ?? "" : "",
                  meaning: card.hanzi === character ? card.meaning ?? "" : "",
                })
              }
            })
          })
          return { ...category, cards: Array.from(normalizedCards.values()) }
        })

        if (localStorage.getItem("basic-one-category-migrated") !== "true") {
          const legacyCards = catalog.aulas ?? []
          if (legacyCards.length > 0 && !savedCategories.some((category) => category.name === "Básico 1")) {
            savedCategories = [...savedCategories, { id: "cat-basic-one", name: "Básico 1", cards: legacyCards }]
          }
          localStorage.setItem("basic-one-category-migrated", "true")
        }

        const basicTwoCards = [
          ...(catalog.licao3 ?? []),
          ...(catalog.licao4 ?? []),
          ...(catalog.licao5 ?? []),
        ]
        const basicTwoIndex = savedCategories.findIndex(
          (category) => category.name.trim().toLocaleLowerCase() === "básico 2",
        )
        if (basicTwoIndex === -1) {
          savedCategories = [
            ...savedCategories,
            { id: "cat-basic-two", name: "Básico 2", cards: basicTwoCards },
          ]
        } else {
          const basicTwoCategory = savedCategories[basicTwoIndex]
          const mergedCards = new Map(basicTwoCategory.cards.map((card) => [card.hanzi, card]))
          basicTwoCards.forEach((card) => {
            if (!mergedCards.has(card.hanzi)) mergedCards.set(card.hanzi, card)
          })
          savedCategories = savedCategories.map((category, index) =>
            index === basicTwoIndex ? { ...category, cards: Array.from(mergedCards.values()) } : category,
          )
        }

        localStorage.setItem("customHanziCategories", JSON.stringify(savedCategories))
        setCustomCategories(savedCategories)
      } catch {
        if (!controller.signal.aborted) setBroadSearchError(true)
      }
    }

    void initializeCatalog()
    return () => controller.abort()
  }, [])

  useEffect(() => () => {
    if (broadSearchTimerRef.current) clearTimeout(broadSearchTimerRef.current)
    broadSearchControllerRef.current?.abort()
    customSearchTimersRef.current.forEach((timer) => clearTimeout(timer))
    customSearchControllersRef.current.forEach((controller) => controller.abort())
  }, [])

  async function runBroadSearch(query: string, offset = 0, append = false) {
    const requestId = ++broadSearchRequestRef.current
    broadSearchControllerRef.current?.abort()
    const controller = new AbortController()
    broadSearchControllerRef.current = controller
    setBroadSearchLoading(true)
    setBroadSearchError(false)

    try {
      const response = await fetch(
        `/api/hanzi/search?q=${encodeURIComponent(query)}&limit=50&offset=${offset}`,
        { signal: controller.signal },
      )
      if (!response.ok) throw new Error("Search request failed")
      const payload = (await response.json()) as { results: HanziCharacterSearchResult[]; hasMore: boolean }
      if (requestId !== broadSearchRequestRef.current) return
      setBroadResults((current) => append ? [...current, ...payload.results] : payload.results)
      setBroadSearchHasMore(payload.hasMore)
    } catch {
      if (!controller.signal.aborted && requestId === broadSearchRequestRef.current) {
        if (!append) {
          setBroadResults([])
          setBroadSearchHasMore(false)
        }
        setBroadSearchError(true)
      }
    } finally {
      if (requestId === broadSearchRequestRef.current) setBroadSearchLoading(false)
    }
  }

  const handleLibrarySearchChange = (value: string) => {
    setSearchTerm(value)
    if (broadSearchTimerRef.current) clearTimeout(broadSearchTimerRef.current)
    broadSearchControllerRef.current?.abort()
    broadSearchRequestRef.current += 1
    setBroadResults([])
    setBroadSearchHasMore(false)
    setBroadSearchError(false)

    const query = value.trim()
    if (!query) {
      setActiveTab(selectedHSKs.length > 0 || selectedCategoryFilters.length > 0 ? "hsk-filter" : "all")
      void runBroadSearch("")
      return
    }

    setActiveTab(selectedHSKs.length > 0 || selectedCategoryFilters.length > 0 ? "hsk-filter" : "all")
    setBroadSearchLoading(true)
    broadSearchTimerRef.current = setTimeout(() => void runBroadSearch(query), 140)
  }

  const loadMoreBroadResults = () => {
    if (!broadSearchLoading && broadSearchHasMore) {
      void runBroadSearch(searchTerm.trim(), broadResults.length, true)
    }
  }

  const runCustomCategorySearch = async (categoryId: string, query: string, offset = 0, append = false) => {
    const requestId = (customSearchRequestsRef.current.get(categoryId) ?? 0) + 1
    customSearchRequestsRef.current.set(categoryId, requestId)
    customSearchControllersRef.current.get(categoryId)?.abort()
    const controller = new AbortController()
    customSearchControllersRef.current.set(categoryId, controller)
    setCustomCategorySearchLoading((current) => ({ ...current, [categoryId]: true }))
    setCustomCategorySearchError((current) => ({ ...current, [categoryId]: false }))

    try {
      const response = await fetch(
        `/api/hanzi/search?q=${encodeURIComponent(query)}&limit=50&offset=${offset}`,
        { signal: controller.signal },
      )
      if (!response.ok) throw new Error("Search request failed")
      const payload = (await response.json()) as { results: HanziCharacterSearchResult[]; hasMore: boolean }
      if (requestId !== customSearchRequestsRef.current.get(categoryId)) return
      setCustomCategorySearchResults((current) => ({
        ...current,
        [categoryId]: append ? [...(current[categoryId] ?? []), ...payload.results] : payload.results,
      }))
      setCustomCategorySearchHasMore((current) => ({ ...current, [categoryId]: payload.hasMore }))
      if (!append) {
        const categoryCards = customCategories.find((category) => category.id === categoryId)?.cards ?? []
        setCustomCategorySelectedIndex((current) => ({ ...current, [categoryId]: payload.results.findIndex((entry) => !categoryCards.some((card) => card.hanzi === entry.character)) }))
      }
    } catch {
      if (!controller.signal.aborted && requestId === customSearchRequestsRef.current.get(categoryId)) {
        if (!append) {
          setCustomCategorySearchResults((current) => ({ ...current, [categoryId]: [] }))
          setCustomCategorySearchHasMore((current) => ({ ...current, [categoryId]: false }))
        }
        setCustomCategorySearchError((current) => ({ ...current, [categoryId]: true }))
      }
    } finally {
      if (requestId === customSearchRequestsRef.current.get(categoryId)) {
        setCustomCategorySearchLoading((current) => ({ ...current, [categoryId]: false }))
      }
    }
  }

  const handleCustomCategorySearchChange = (categoryId: string, value: string) => {
    setCustomCategorySearch((current) => ({ ...current, [categoryId]: value }))
    setCustomCategorySelectedIndex((current) => ({ ...current, [categoryId]: 0 }))
    const timer = customSearchTimersRef.current.get(categoryId)
    if (timer) clearTimeout(timer)
    customSearchControllersRef.current.get(categoryId)?.abort()
    customSearchRequestsRef.current.set(categoryId, (customSearchRequestsRef.current.get(categoryId) ?? 0) + 1)
    setCustomCategorySearchResults((current) => ({ ...current, [categoryId]: [] }))
    setCustomCategorySearchHasMore((current) => ({ ...current, [categoryId]: false }))
    setCustomCategorySearchError((current) => ({ ...current, [categoryId]: false }))

    const query = value.trim()
    if (!query) {
      setCustomCategorySearchLoading((current) => ({ ...current, [categoryId]: false }))
      return
    }

    setCustomCategorySearchLoading((current) => ({ ...current, [categoryId]: true }))
    customSearchTimersRef.current.set(categoryId, setTimeout(() => {
      void runCustomCategorySearch(categoryId, query)
    }, 140))
  }

  const handleAddCustomCategoryResult = (categoryId: string, entry: HanziCharacterSearchResult) => {
    addCardToCustomCategory(categoryId, {
      hanzi: entry.character,
      pinyin: entry.pinyin.join(", "),
      meaning: entry.meanings.join("; "),
    })
    const nextIndex = (customCategorySearchResults[categoryId] ?? []).findIndex((result) =>
      result.character !== entry.character && !customCategories.find((category) => category.id === categoryId)?.cards.some((card) => card.hanzi === result.character),
    )
    setCustomCategorySelectedIndex((current) => ({ ...current, [categoryId]: nextIndex }))
    requestAnimationFrame(() => customCategorySearchInputRefs.current.get(categoryId)?.focus())
  }

  const handleCustomCategorySearchKeyDown = (
    categoryId: string,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    const matches = customCategorySearchResults[categoryId] ?? []
    const categoryCards = customCategories.find((category) => category.id === categoryId)?.cards ?? []
    const availableIndices = matches
      .map((entry, index) => categoryCards.some((card) => card.hanzi === entry.character) ? -1 : index)
      .filter((index) => index >= 0)
    if (availableIndices.length === 0) return

    const currentIndex = customCategorySelectedIndex[categoryId] ?? availableIndices[0]
    const directions: Record<string, { x: number; y: number }> = {
      ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
    }
    const direction = directions[event.key]
    if (direction) {
      const currentOption = document.getElementById(`category-search-result-${categoryId}-${currentIndex}`)
      if (!currentOption) return
      event.preventDefault()
      const currentRect = currentOption.getBoundingClientRect()
      const next = availableIndices.filter((index) => index !== currentIndex).map((index) => {
        const rect = document.getElementById(`category-search-result-${categoryId}-${index}`)?.getBoundingClientRect()
        if (!rect) return null
        const dx = rect.left + rect.width / 2 - currentRect.left - currentRect.width / 2
        const dy = rect.top + rect.height / 2 - currentRect.top - currentRect.height / 2
        const forward = dx * direction.x + dy * direction.y
        return forward > 0 ? { index, score: forward + Math.abs(dx * direction.y - dy * direction.x) * 2 } : null
      }).filter((option): option is { index: number; score: number } => option !== null).sort((a, b) => a.score - b.score)[0]
      if (next) {
        setCustomCategorySelectedIndex((current) => ({ ...current, [categoryId]: next.index }))
        requestAnimationFrame(() => document.getElementById(`category-search-result-${categoryId}-${next.index}`)?.scrollIntoView({ block: "nearest" }))
      }
      return
    }

    if (event.key === "Enter" && availableIndices.includes(currentIndex)) {
      event.preventDefault()
      handleAddCustomCategoryResult(categoryId, matches[currentIndex])
      handleCustomCategorySearchChange(categoryId, "")
    }
  }

  const loadMoreCustomCategoryResults = (categoryId: string) => {
    const results = customCategorySearchResults[categoryId] ?? []
    if (!customCategorySearchLoading[categoryId] && customCategorySearchHasMore[categoryId]) {
      void runCustomCategorySearch(categoryId, (customCategorySearch[categoryId] ?? "").trim(), results.length, true)
    }
  }

  const handleCardDragStart = (event: DragEvent<HTMLElement>, card: Flashcard | HanziCharacterSearchResult) => {
    const draggedCard = "character" in card
      ? { hanzi: card.character, pinyin: card.pinyin?.join(", ") ?? "", meaning: card.meanings?.join("; ") ?? "" }
      : { hanzi: card.hanzi, pinyin: card.pinyin ?? "", meaning: card.meaning ?? "" }
    if (selectionGesture.current) {
      event.preventDefault()
      return
    }
    const inBatch = shiftSelectedCards.some((selected) => selected.hanzi === draggedCard.hanzi)
    const inCart = selectedCards.some((selected) => selected.hanzi === draggedCard.hanzi)
    const cardsToDrag = inBatch ? shiftSelectedCards : inCart ? selectedCards : [draggedCard]
    event.dataTransfer.setData("text/plain", JSON.stringify(cardsToDrag))
    event.dataTransfer.effectAllowed = "copy"
    draggingCardsRef.current = true
    setDraggingCards(true)

    const preview = document.createElement("div")
    preview.className = "pointer-events-none fixed left-0 top-0 z-50 flex items-center gap-2 rounded-xl border border-border bg-card p-2 text-card-foreground shadow-xl"
    for (const dragged of cardsToDrag.slice(0, 3)) {
      const miniCard = document.createElement("span")
      miniCard.className = "hanzi-display flex size-10 items-center justify-center rounded-md border border-border bg-background text-2xl"
      miniCard.lang = "zh"
      miniCard.textContent = dragged.hanzi
      preview.appendChild(miniCard)
    }
    const count = document.createElement("span")
    count.className = "rounded-md bg-primary px-2 py-1 text-sm font-semibold text-primary-foreground"
    count.textContent = String(cardsToDrag.length)
    preview.appendChild(count)
    document.body.appendChild(preview)
    event.dataTransfer.setDragImage(preview, 16, 16)
    requestAnimationFrame(() => preview.remove())
  }

  const handleCardDragEnd = () => {
    draggingCardsRef.current = false
    setDraggingCards(false)
    setDragOverCategoryId(null)
    setDragOverCart(false)
  }

  const handleCategoryDragOver = (event: DragEvent<HTMLElement>, categoryId: string) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = "copy"
    setDragOverCategoryId((current) => current === categoryId ? current : categoryId)
  }

  const handleCategoryDrop = (event: DragEvent<HTMLElement>, categoryId: string) => {
    event.preventDefault()
    setDragOverCategoryId(null)
    try {
      const payload = JSON.parse(event.dataTransfer.getData("text/plain")) as Flashcard | Flashcard[]
      const droppedCards = Array.isArray(payload) ? payload : [payload]
      const validCards = droppedCards
        .filter((card) => typeof card.hanzi === "string" && card.hanzi)
        .map((card) => ({
          hanzi: card.hanzi,
          pinyin: typeof card.pinyin === "string" ? card.pinyin : "",
          meaning: typeof card.meaning === "string" ? card.meaning : "",
        }))
      addCardsToCustomCategory(categoryId, validCards)
    } catch {
      setDragOverCategoryId(null)
    }
  }

  const handleCartDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setDragOverCart(false)
    try {
      const payload = JSON.parse(event.dataTransfer.getData("text/plain")) as Flashcard | Flashcard[]
      const droppedCards = Array.isArray(payload) ? payload : [payload]
      addAllCards(droppedCards.filter((card) => typeof card.hanzi === "string" && card.hanzi))
      setShiftSelectedCards([])
    } catch {
      setDragOverCart(false)
    }
  }

  const persistCustomCategories = (categories: FlashcardCategory[]) => {
    setCustomCategories(categories)
    localStorage.setItem("customHanziCategories", JSON.stringify(categories))
  }

  const openCategoryModal = () => {
    setNewCategoryName("")
    setShowCategoryModal(true)
  }

  const handleCreateCategory = () => {
    const name = newCategoryName.trim()
    if (!name) return
    const newCategory = {
      id: `cat-${Date.now()}`,
      name,
      cards: [],
    }
    persistCustomCategories([...customCategories, newCategory])
    setShowCategoryModal(false)
    setPrimaryView("categories")
    setCategoryScope("all")
    setActiveTab(`custom-${newCategory.id}`)
    window.scrollTo({ top: 0 })
  }

  const addCardsToCustomCategory = (categoryId: string, cards: Flashcard[]) => {
    const updatedCategories = customCategories.map((category) => {
      if (category.id !== categoryId) return category
      const cardMap = new Map(category.cards.map((card) => [card.hanzi, card]))
      cards.forEach((card) => {
        if (!cardMap.has(card.hanzi)) cardMap.set(card.hanzi, card)
      })
      return { ...category, cards: Array.from(cardMap.values()) }
    })
    persistCustomCategories(updatedCategories)
  }

  const addCardToCustomCategory = (categoryId: string, card: Flashcard) => {
    addCardsToCustomCategory(categoryId, [card])
  }

  const handleDeleteCategory = (id: string) => {
    const remaining = customCategories.filter((c) => c.id !== id)
    persistCustomCategories(remaining)
    setCategoryToDelete(null)
    if (activeTab === `custom-${id}`) {
      setActiveTab("")
    }
  }

  const isAlreadyAdded = (hanzi: string) => {
    // Use existingFlashcards if onRemoveCard is provided, otherwise check against flashcards (from updates)
    const cardsToCheck = onRemoveCard ? existingFlashcards : flashcards
    return cardsToCheck.some((card) => card.hanzi === hanzi)
  }

  const addCardToFlashcards = (card: Flashcard) => {
    if (isAlreadyAdded(card.hanzi)) return
    setSelectedCards((current) => current.some((item) => item.hanzi === card.hanzi) ? current : [...current, card])
    toast.success(`${card.hanzi} adicionado`, { description: "Hanzi adicionado à sua seleção." })
  }

  const removeCardFromCart = (hanzi: string) => {
    setSelectedCards((current) => current.filter((card) => card.hanzi !== hanzi))
  }

  const toggleCardSelection = (card: Flashcard) => {
    if (isAlreadyAdded(card.hanzi)) return
    setShiftSelectedCards((current) => current.some((item) => item.hanzi === card.hanzi)
      ? current.filter((item) => item.hanzi !== card.hanzi)
      : [...current, card])
  }

  const selectedCartHanzi = new Set(selectedCards.map((card) => card.hanzi))
  const batchHasCardsInCart = shiftSelectedCards.some((card) => selectedCartHanzi.has(card.hanzi))
  const batchHasCardsToAdd = shiftSelectedCards.some((card) => !selectedCartHanzi.has(card.hanzi) && !isAlreadyAdded(card.hanzi))

  const addShiftSelectionToList = () => {
    addAllCards(shiftSelectedCards)
    setShiftSelectedCards([])
  }

  const removeShiftSelectionFromList = () => {
    const selectedHanzi = new Set(shiftSelectedCards.map((card) => card.hanzi))
    setSelectedCards((current) => current.filter((card) => !selectedHanzi.has(card.hanzi)))
    setShiftSelectedCards([])
  }

  const openCatalogCardDetails = (card: Flashcard) => {
    setSelectedBroadHanzi({
      character: card.hanzi,
      unicode: `U+${card.hanzi.codePointAt(0)?.toString(16).toUpperCase()}`,
      pinyin: card.pinyin ? card.pinyin.split(",").map((value: string) => value.trim()) : [],
      meanings: card.meaning ? card.meaning.split(";").map((value: string) => value.trim()) : [],
    })
  }

  const addAllCards = (categoryCards: Flashcard[]) => {
    setSelectedCards((current) => {
      const inCart = new Set(current.map((card) => card.hanzi))
      const newCards = categoryCards.filter((card) => {
        if (inCart.has(card.hanzi) || isAlreadyAdded(card.hanzi)) return false
        inCart.add(card.hanzi)
        return true
      })
      return [...current, ...newCards]
    })
  }

  const addAllFromCategory = (category: string) => {
    addAllCards(hanziCatalog[category as keyof typeof hanziCatalog])
  }

  const toggleCategoryFilter = (category: string) => {
    const next = selectedCategoryFilters.includes(category)
      ? selectedCategoryFilters.filter((item) => item !== category)
      : [...selectedCategoryFilters, category]
    setSelectedCategoryFilters(next)
    setActiveTab(next.length > 0 || selectedHSKs.length > 0 ? "hsk-filter" : "all")
  }

  const toggleHSKFilter = (level: string, checked: boolean) => {
    const next = checked
      ? [...selectedHSKs, level]
      : selectedHSKs.filter((item) => item !== level)
    setSelectedHSKs(next)
    setActiveTab(next.length > 0 || selectedCategoryFilters.length > 0 ? "hsk-filter" : "all")
  }

  // Renamed from handleAddCards to handleAddToFlashcards based on updates
  const handleAddToFlashcards = () => {
    if (selectedCards.length > 0) {
      const count = selectedCards.length
      onAddCards(selectedCards)
      setSelectedCards([])
      toast.success(`${count} ${count === 1 ? "hanzi adicionado" : "hanzis adicionados"}`, {
        description: "Adicionados à sua lista de estudos.",
      })
    }
  }

  const selectedHanziCards = useMemo(() => {
    const filters = selectedCategoryFilters.length > 0 ? selectedCategoryFilters : selectedHSKs
    const uniqueCards = new Map<string, Flashcard>()
    filters.forEach((filter) => {
      ;(hanziCatalog[filter as keyof typeof hanziCatalog] ?? []).forEach((card) => {
        if (!uniqueCards.has(card.hanzi)) uniqueCards.set(card.hanzi, card)
      })
    })

    const cards = Array.from(uniqueCards.values())
    if (selectedHSKs.length === 0 || selectedCategoryFilters.length === 0) return cards
    const allowedHanzi = new Set(
      selectedHSKs.flatMap((level) => (hanziCatalog[level as keyof typeof hanziCatalog] ?? []).map((card) => card.hanzi)),
    )
    return cards.filter((card) => allowedHanzi.has(card.hanzi))
  }, [hanziCatalog, selectedHSKs, selectedCategoryFilters])

  const filterCards = (cards: Flashcard[]) => {
    if (!searchTerm) return cards
    return cards.filter(
      (card) =>
        card.hanzi.includes(searchTerm) ||
        card.pinyin.toLowerCase().includes(searchTerm.toLowerCase()) ||
        card.meaning.toLowerCase().includes(searchTerm.toLowerCase()),
    )
  }

  const renderCategoryCardGrid = (cards: Flashcard[], categoryId?: string) => (
    cards.length === 0 ? (
      <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Esta categoria ainda não tem hanzis.</p>
    ) : (
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Hanzis da categoria">
        {cards.map((card) => {
          const alreadyAdded = isAlreadyAdded(card.hanzi)
          const inCart = selectedCards.some((item) => item.hanzi === card.hanzi)
          return (
            <li key={card.hanzi} className="flex min-w-0 items-center rounded-lg border border-border bg-card" draggable onDragStart={(event) => handleCardDragStart(event, card)} onDragEnd={handleCardDragEnd}>
              <button type="button" disabled={alreadyAdded} onClick={() => inCart ? removeCardFromCart(card.hanzi) : addCardToFlashcards(card)} aria-label={alreadyAdded ? `${card.hanzi} já adicionado` : inCart ? `Remover ${card.hanzi} da seleção` : `Selecionar ${card.hanzi}`} className={cn("flex min-h-16 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg p-3 text-left text-card-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60", !alreadyAdded && !inCart && "hover:bg-accent hover:text-accent-foreground")}>
                <span className="flex min-w-0 items-center gap-2"><span lang="zh" className="hanzi-display text-2xl leading-none">{card.hanzi}</span>{card.pinyin && <span className="truncate text-sm text-muted-foreground">{card.pinyin}</span>}</span>
                {alreadyAdded || inCart ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Plus aria-hidden="true" className="size-4 shrink-0" />}
              </button>
              {categoryId && <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label={`Remover ${card.hanzi} da categoria`} onClick={() => persistCustomCategories(customCategories.map((category) => category.id === categoryId ? { ...category, cards: category.cards.filter((item) => item.hanzi !== card.hanzi) } : category))}><Trash2 /></Button>}
            </li>
          )
        })}
      </ul>
    )
  )

  const renderCardGrid = (cards: Flashcard[]) => (
    <div className="grid select-none grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
      {filterCards(cards).map((card) => {
        const alreadyAdded = isAlreadyAdded(card.hanzi)
        const inCart = selectedCards.some((item) => item.hanzi === card.hanzi)
        const isShiftSelected = shiftSelectedCards.some((item) => item.hanzi === card.hanzi)
        return (
          <article
            key={card.hanzi}
            data-selection-hanzi={card.hanzi}
            draggable
            onDragStart={(event) => handleCardDragStart(event, card)}
            onDragEnd={handleCardDragEnd}
            className={cn(
              "flex h-44 flex-col rounded-lg border-2 bg-card p-3 transition-shadow",
              "border-border",
              !alreadyAdded && !inCart && !isShiftSelected && "hover:border-primary/50 hover:shadow-lg",
              inCart && "border-primary ring-1 ring-primary/30",
              isShiftSelected && "border-amber-500 ring-2 ring-amber-500/30",
            )}
          >
            <button
              type="button"
              onClick={(event) => event.shiftKey ? toggleCardSelection(card) : openCatalogCardDetails(card)}
              aria-label={`Ver detalhes de ${card.hanzi}. Segure Shift e clique para selecionar`}
              className="flex min-h-0 w-full flex-1 flex-col items-center justify-center scroll-mt-64 rounded-md p-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="hanzi-display mb-2 block text-4xl" lang="zh">{card.hanzi}</span>
              <span className="block text-sm text-muted-foreground">
                {card.pinyin.trim() || "Leitura não cadastrada"}
              </span>
                  <span className="mt-2 block text-xs text-primary">Ver detalhes</span>

            </button>
            <Button
              type="button"
              size="sm"
              variant={alreadyAdded || inCart ? "secondary" : "default"}
              disabled={alreadyAdded}
              aria-label={alreadyAdded ? `${card.hanzi} já adicionado aos flashcards` : inCart ? `Remover ${card.hanzi} da seleção` : `Selecionar ${card.hanzi}`}
              onClick={() => inCart ? removeCardFromCart(card.hanzi) : addCardToFlashcards(card)}
              className={cn("mt-auto w-full justify-center", inCart && "hover:bg-secondary hover:text-secondary-foreground", isShiftSelected && !inCart && !alreadyAdded && "hover:bg-primary hover:text-primary-foreground")}
            >
              {alreadyAdded ? <Check data-icon="inline-start" /> : inCart ? <X data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
              {alreadyAdded ? "Adicionado" : inCart ? "Remover" : "Selecionar"}
            </Button>
          </article>
        )
      })}
    </div>
  )

  const renderBroadSearchResults = () => {
    if (broadSearchError && broadResults.length === 0) return <p className="text-muted-foreground">Não foi possível concluir a busca.</p>
    if (broadResults.length === 0 && broadSearchLoading) return <p className="text-muted-foreground">Buscando no catálogo completo...</p>
    if (broadResults.length === 0) return <p className="text-muted-foreground">Nenhum hanzi encontrado.</p>

    return (
      <div className="flex flex-col gap-4">
        <div className="grid select-none grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {broadResults.map((entry) => {
            const alreadyAdded = isAlreadyAdded(entry.character)
            const inCart = selectedCards.some((item) => item.hanzi === entry.character)
            const isShiftSelected = shiftSelectedCards.some((item) => item.hanzi === entry.character)
            const card = { hanzi: entry.character, pinyin: entry.pinyin.join(", "), meaning: entry.meanings.join("; ") }
            return (
              <article
                key={entry.character}
                data-selection-hanzi={entry.character}
                draggable
                onDragStart={(event) => handleCardDragStart(event, entry)}
                onDragEnd={handleCardDragEnd}
                className={cn("flex h-44 flex-col rounded-lg border-2 border-border bg-card p-3 transition-shadow", !alreadyAdded && !inCart && !isShiftSelected && "hover:border-primary/50 hover:shadow-lg", inCart && "border-primary ring-1 ring-primary/30", isShiftSelected && "border-amber-500 ring-2 ring-amber-500/30")}
              >
                <button
                  type="button"
                  onClick={(event) => event.shiftKey ? toggleCardSelection(card) : setSelectedBroadHanzi(entry)}
                  className="flex min-h-0 w-full flex-1 flex-col items-center justify-center scroll-mt-64 rounded-md p-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Ver detalhes de ${entry.character}`}
                >
                  <span className="hanzi-display mb-2 block text-4xl" lang="zh">{entry.character}</span>
                  <span className="block text-sm text-muted-foreground">{entry.pinyin[0] ?? "Leitura não cadastrada"}</span>
              <span className="mt-2 block text-xs text-primary">Ver detalhes</span>

                </button>
                <Button
                  type="button"
                  size="sm"
                  variant={alreadyAdded || inCart ? "secondary" : "default"}
                  disabled={alreadyAdded}
                  aria-label={alreadyAdded ? `${entry.character} já adicionado aos flashcards` : inCart ? `Remover ${entry.character} da seleção` : `Selecionar ${entry.character}`}
                  onClick={() => inCart ? removeCardFromCart(entry.character) : addCardToFlashcards(card)}
                  className={cn("mt-auto w-full justify-center", inCart && "hover:bg-secondary hover:text-secondary-foreground", isShiftSelected && !inCart && !alreadyAdded && "hover:bg-primary hover:text-primary-foreground")}
                >
                  {alreadyAdded ? <Check data-icon="inline-start" /> : inCart ? <X data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
                  {alreadyAdded ? "Adicionado" : inCart ? "Remover" : "Selecionar"}
                </Button>
              </article>
            )
          })}
        </div>
        {broadSearchLoading && <p className="text-sm text-muted-foreground">Carregando mais resultados...</p>}
        {broadSearchError && <p className="text-sm text-destructive">Não foi possível carregar mais resultados.</p>}
        {broadSearchHasMore && (
          <Button type="button" variant="outline" onClick={loadMoreBroadResults} disabled={broadSearchLoading}>
            Carregar mais resultados
          </Button>
        )}
      </div>
    )
  }

  return (
    <div
      className="min-h-screen bg-background text-foreground"
      {...selectionHandlers}
      onDragOver={(event) => {
        if (draggingCardsRef.current && !event.defaultPrevented) {
          event.preventDefault()
          event.dataTransfer.dropEffect = "copy"
        }
      }}
    >
      <Toaster position="top-right" richColors />
      <div ref={selectionBoxRef} aria-hidden="true" className="pointer-events-none fixed z-50 hidden border border-primary bg-primary/15" />
      <header className="border-b bg-background">
        <div className="container mx-auto flex items-center gap-4 px-4 py-4">
          <Button variant="ghost" onClick={isCategoryDetail ? () => { setActiveTab(""); window.scrollTo({ top: 0 }) } : onClose} aria-label={isCategoryDetail ? "Voltar para categorias" : "Voltar"}>
            <ArrowLeft data-icon="inline-start" />
            Voltar
          </Button>
          <h1 className="text-xl font-bold sm:text-2xl">Biblioteca de Hanzis</h1>
        </div>
      </header>

      <main className="container mx-auto px-4 pt-5 pb-28 md:pt-12 lg:pb-12">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:gap-8">
          <section className="min-w-0">
            {!isCategoryDetail && <div className="mb-4 grid grid-cols-2 rounded-lg border border-border bg-muted p-1 md:mb-5 md:flex md:w-fit md:gap-2 md:border-0 md:bg-transparent md:p-0" role="group" aria-label="Seções da biblioteca">
              <Button
                type="button"
                aria-pressed={primaryView === "library"}
                variant="ghost"
                onClick={() => {
                  setPrimaryView("library")
                  setActiveTab(selectedHSKs.length > 0 || selectedCategoryFilters.length > 0 ? "hsk-filter" : "all")
                }}
                className={cn(
                  "h-10 w-full rounded-md px-2 text-sm md:w-auto md:px-4",
                  primaryView === "library"
                    ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:text-primary-foreground"
                    : "text-muted-foreground hover:bg-transparent hover:text-foreground md:border md:border-border md:bg-background md:text-foreground md:hover:bg-muted",
                )}
              >
                Biblioteca completa
              </Button>
              <Button
                type="button"
                aria-pressed={primaryView === "categories"}
                variant="ghost"
                onClick={() => {
                  setPrimaryView("categories")
                  setActiveTab("")
                }}
                className={cn(
                  "h-10 w-full rounded-md px-2 text-sm md:w-auto md:px-4",
                  primaryView === "categories"
                    ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:text-primary-foreground"
                    : "text-muted-foreground hover:bg-transparent hover:text-foreground md:border md:border-border md:bg-background md:text-foreground md:hover:bg-muted",
                )}
              >
                Categorias
              </Button>
            </div>}
            {isCategoryDetail && <Button type="button" variant="ghost" onClick={() => { setActiveTab(""); window.scrollTo({ top: 0 }) }} className="mb-4 -ml-2"><ArrowLeft data-icon="inline-start" /> Todas as categorias</Button>}
        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            setActiveTab(value)
          }}
        >
          <div className="flex flex-col gap-5">
            {primaryView === "library" && <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-2xl font-bold">Explore a biblioteca</h2><p className="mt-1 hidden text-sm text-muted-foreground lg:block">Arraste para selecionar uma área ou segure Shift e clique. Depois, arraste a seleção ou adicione-a à lista.</p></div>
            </div>}
            {primaryView === "library" && (
              <div className="flex flex-wrap gap-2 md:hidden" aria-label="Filtros da biblioteca">
                <Drawer>
                  <DrawerTrigger asChild>
                    <Button type="button" size="sm" variant={selectedHSKs.length ? "secondary" : "outline"} className="rounded-full">
                      HSK {selectedHSKs.length > 0 && <Badge variant="secondary">{selectedHSKs.length}</Badge>} <ChevronDown data-icon="inline-end" />
                    </Button>
                  </DrawerTrigger>
                  <DrawerContent>
                    <DrawerHeader>
                      <DrawerTitle>Nível HSK</DrawerTitle>
                      <DrawerDescription>Selecione um ou mais níveis para filtrar os hanzis.</DrawerDescription>
                    </DrawerHeader>
                    <div className="flex flex-wrap gap-2 px-4 pb-4" role="group" aria-label="Filtrar por nível HSK">
                      {HSK_LEVELS.map((level, index) => {
                        const active = selectedHSKs.includes(level)
                        return <Button key={level} type="button" size="sm" variant={active ? "default" : "outline"} aria-pressed={active} onClick={() => toggleHSKFilter(level, !active)} className="rounded-full">HSK {index + 1}</Button>
                      })}
                    </div>
                    <DrawerFooter><DrawerClose asChild><Button type="button">Ver resultados</Button></DrawerClose></DrawerFooter>
                  </DrawerContent>
                </Drawer>
                <Drawer>
                  <DrawerTrigger asChild>
                    <Button type="button" size="sm" variant={selectedCategoryFilters.length ? "secondary" : "outline"} className="rounded-full">
                      Categorias {selectedCategoryFilters.length > 0 && <Badge variant="secondary">{selectedCategoryFilters.length}</Badge>} <ChevronDown data-icon="inline-end" />
                    </Button>
                  </DrawerTrigger>
                  <DrawerContent>
                    <DrawerHeader>
                      <DrawerTitle>Categorias</DrawerTitle>
                      <DrawerDescription>Selecione um ou mais temas para filtrar os hanzis.</DrawerDescription>
                    </DrawerHeader>
                    <div className="flex flex-wrap gap-2 overflow-y-auto px-4 pb-4" role="group" aria-label="Filtrar por categoria">
                      {[
                        ["numbers", "Números"], ["colors", "Cores"], ["family", "Família"], ["food", "Comida"],
                        ["animals", "Animais"], ["verbs", "Verbos"], ["adjectives", "Adjetivos"], ["places", "Lugares"],
                        ["professions", "Profissões"], ["time", "Tempo"], ["weather", "Clima"],
                      ].map(([category, label]) => {
                        const active = selectedCategoryFilters.includes(category)
                        return <Button key={category} type="button" size="sm" variant={active ? "default" : "outline"} aria-pressed={active} onClick={() => toggleCategoryFilter(category)} className="rounded-full">{label}</Button>
                      })}
                    </div>
                    <DrawerFooter><DrawerClose asChild><Button type="button">Ver resultados</Button></DrawerClose></DrawerFooter>
                  </DrawerContent>
                </Drawer>
              </div>
            )}
            <div className="w-full">
              <div>
                {primaryView === "library" && (
                  <section
                    id="hanzi-catalog-filter-panel"
                    className="hidden pb-2 md:block"
                    aria-label="Filtros da biblioteca"
                  >
                    <h3 className="mb-2 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Nível HSK</h3>
                    <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por nível HSK">
                      {HSK_LEVELS.map((level, index) => {
                        const active = selectedHSKs.includes(level)
                        return (
                          <Button key={level} type="button" size="sm" variant={active ? "default" : "outline"} aria-pressed={active} onClick={() => toggleHSKFilter(level, !active)} className="rounded-full">
                            HSK {index + 1}
                          </Button>
                        )
                      })}
                    </div>
                    <h3 className="mb-2 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Temas</h3>
                    <div className="flex flex-wrap gap-2">
                      {[
                        ["numbers", "Números"], ["colors", "Cores"], ["family", "Família"], ["food", "Comida"],
                        ["animals", "Animais"], ["verbs", "Verbos"], ["adjectives", "Adjetivos"], ["places", "Lugares"],
                        ["professions", "Profissões"], ["time", "Tempo"], ["weather", "Clima"],
                      ].map(([category, label]) => {
                        const active = selectedCategoryFilters.includes(category)
                        return (
                          <Button
                            key={category}
                            type="button"
                            size="sm"
                            variant={active ? "default" : "outline"}
                            aria-pressed={active}
                            onClick={() => toggleCategoryFilter(category)}
                            className="rounded-full"
                          >
                            {label}
                          </Button>
                        )
                      })}
                    </div>
                  </section>
                )}
                {primaryView === "categories" && !isCategoryDetail && (
                  <section className="mt-2 flex flex-col gap-4" aria-labelledby="categories-heading">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 id="categories-heading" className="text-2xl font-bold leading-tight">Categorias</h2>
                        <p className="mt-1 text-sm text-muted-foreground">Abra uma categoria para escolher seus hanzis.</p>
                      </div>
                      <Button type="button" variant="outline" size="sm" onClick={openCategoryModal} className="rounded-full">
                        <FolderPlus data-icon="inline-start" /> Nova categoria
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar categorias">
                      {([["all", "Todas"], ["preset", "Da plataforma"], ["custom", "Minhas categorias"]] as const).map(([scope, label]) => (
                        <Button key={scope} type="button" size="sm" variant={categoryScope === scope ? "default" : "outline"} aria-pressed={categoryScope === scope} onClick={() => { setCategoryScope(scope); setActiveTab("") }} className="rounded-full">{label}</Button>
                      ))}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2" aria-label="Categorias disponíveis">
                      {categoryScope !== "custom" && HSK_LEVELS.map((level, index) => (
                        <Button key={level} type="button" variant={activeTab === `preset-${level}` ? "secondary" : "outline"} className="h-auto min-h-14 justify-between gap-3 py-3 text-left" onClick={() => { setActiveTab(`preset-${level}`); window.scrollTo({ top: 0 }) }}>
                          <span>HSK {index + 1}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">{HANZI_CATALOG_REFERENCES[level].length} hanzis</span>
                        </Button>
                      ))}
                      {categoryScope !== "preset" && customCategories.map((category) => (
                        <Button key={category.id} type="button" variant={activeTab === `custom-${category.id}` ? "secondary" : "outline"} className={cn("h-auto min-h-14 justify-between gap-3 py-3 text-left", dragOverCategoryId === category.id && "bg-primary/15 ring-2 ring-primary")} onClick={() => { setActiveTab(`custom-${category.id}`); window.scrollTo({ top: 0 }) }} onDragOver={(event) => handleCategoryDragOver(event, category.id)} onDrop={(event) => handleCategoryDrop(event, category.id)} onDragLeave={() => setDragOverCategoryId(null)}>
                          <span className="min-w-0 truncate">{category.name}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">{category.cards.length} {category.cards.length === 1 ? "hanzi" : "hanzis"}</span>
                        </Button>
                      ))}
                    </div>
                    {categoryScope === "custom" && customCategories.length === 0 && <p className="text-sm text-muted-foreground">Você ainda não criou categorias.</p>}
                  </section>
                )}

                {/* Desktop sidebar - modified from existing */}
                <TabsList className="hidden">
                  <TabsTrigger value="all" className="w-full justify-start">
                    Biblioteca completa
                  </TabsTrigger>
                  <TabsTrigger value="hsk-filter">Resultados filtrados</TabsTrigger>
                  {HSK_LEVELS.map((level, index) => <TabsTrigger key={level} value={`preset-${level}`}>HSK {index + 1}</TabsTrigger>)}
                  {customCategories.map((category) => <TabsTrigger key={category.id} value={`custom-${category.id}`}>{category.name}</TabsTrigger>)}
                  <TabsTrigger value="hsk1" className="w-full justify-start">
                    HSK 1
                  </TabsTrigger>
                  <TabsTrigger value="hsk2" className="w-full justify-start">
                    HSK 2
                  </TabsTrigger>
                  <TabsTrigger value="hsk3" className="w-full justify-start">
                    HSK 3
                  </TabsTrigger>
                  <TabsTrigger value="hsk4" className="w-full justify-start">
                    HSK 4
                  </TabsTrigger>
                  <TabsTrigger value="hsk5" className="w-full justify-start">
                    HSK 5
                  </TabsTrigger>
                  <TabsTrigger value="hsk6" className="w-full justify-start">
                    HSK 6
                  </TabsTrigger>
                  <TabsTrigger value="numbers" className="w-full justify-start">
                    Números
                  </TabsTrigger>
                  <TabsTrigger value="colors" className="w-full justify-start">
                    Cores
                  </TabsTrigger>
                  <TabsTrigger value="family" className="w-full justify-start">
                    Família
                  </TabsTrigger>
                  <TabsTrigger value="food" className="w-full justify-start">
                    Comida
                  </TabsTrigger>
                  <TabsTrigger value="animals" className="w-full justify-start">
                    Animais
                  </TabsTrigger>
                  <TabsTrigger value="verbs" className="w-full justify-start">
                    Verbos
                  </TabsTrigger>
                  <TabsTrigger value="adjectives" className="w-full justify-start">
                    Adjetivos
                  </TabsTrigger>
                  <TabsTrigger value="places" className="w-full justify-start">
                    Lugares
                  </TabsTrigger>
                  <TabsTrigger value="professions" className="w-full justify-start">
                    Profissões
                  </TabsTrigger>
                  <TabsTrigger value="time" className="w-full justify-start">
                    Tempo
                  </TabsTrigger>
                  <TabsTrigger value="weather" className="w-full justify-start">
                    Clima
                  </TabsTrigger>
                </TabsList>

              </div>
            </div>

            {primaryView === "library" && <div className="relative">
              <label htmlFor="hanzi-catalog-search" className="sr-only">
                Pesquisar por hanzi, pinyin ou significado
              </label>
              <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <PinyinToneInput
                id="hanzi-catalog-search"
                trackNeutralToneForSearch
                placeholder="Buscar por hanzi, pinyin ou significado..."
                value={searchTerm}
                onValueChange={handleLibrarySearchChange}
                className={cn("pl-10", searchTerm && "pr-10")}
              />
              {searchTerm && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleLibrarySearchChange("")}
                  aria-label="Limpar pesquisa"
                  className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                >
                  <X />
                </Button>
              )}
            </div>}

            <div className="w-full">
              <TabsContent value="hsk-filter" className="space-y-4 mt-0">
                {selectedHSKs.length > 0 && (
                  <p className="text-sm text-muted-foreground">Níveis selecionados: {selectedHSKs.map((level) => `HSK ${level.slice(-1)}`).join(", ")}</p>
                )}
                {filterCards(selectedHanziCards).length > 0 ? renderCardGrid(selectedHanziCards) : <p className="py-8 text-center text-sm text-muted-foreground">Nenhum hanzi encontrado para os filtros selecionados.</p>}
              </TabsContent>
              <TabsContent value="all" className="space-y-4 mt-0">
                {renderBroadSearchResults()}
              </TabsContent>

              {Object.entries(hanziCatalog)
                .filter(([category]) => !["aulas", "licao3", "licao4", "licao5"].includes(category))
                .map(([category, cards]) => (
                <TabsContent key={category} value={category} className="space-y-4 mt-0">
                  <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-bold capitalize">
                      {category === "hsk1" && "HSK Nível 1"}
                      {category === "hsk2" && "HSK Nível 2"}
                      {category === "hsk3" && "HSK Nível 3"}
                      {category === "hsk4" && "HSK Nível 4"}
                      {category === "hsk5" && "HSK Nível 5"}
                      {category === "hsk6" && "HSK Nível 6"}
                      {category === "numbers" && "Números"}
                      {category === "colors" && "Cores"}
                      {category === "family" && "Família"}
                      {category === "food" && "Comida"}
                      {category === "animals" && "Animais"}
                      {category === "verbs" && "Verbos Comuns"}
                      {category === "adjectives" && "Adjetivos"}
                      {category === "places" && "Lugares"}
                      {category === "professions" && "Profissões"}
                      {category === "time" && "Tempo"}
                      {category === "weather" && "Clima"}
                    </h2>
                    <Button variant="outline" onClick={() => addAllFromCategory(category)}>
                      Adicionar Todos
                    </Button>
                  </div>

                  {renderCardGrid(cards)}
                </TabsContent>
              ))}

              {HSK_LEVELS.map((level, index) => (
                <TabsContent key={level} value={`preset-${level}`} id={`category-panel-${level}`} className="mt-0 data-[state=active]:flex data-[state=active]:flex-col data-[state=active]:gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><h3 className="text-2xl font-bold">HSK {index + 1}</h3><p className="text-sm text-muted-foreground">Selecione os hanzis que deseja estudar.</p></div>
                    <Button type="button" variant="outline" size="sm" disabled={!hanziCatalog[level]} onClick={() => addAllCards(hanziCatalog[level] ?? [])}><Plus data-icon="inline-start" /> Adicionar todos</Button>
                  </div>
                  {hanziCatalog[level] ? renderCategoryCardGrid(hanziCatalog[level]) : <p className="text-sm text-muted-foreground">Carregando hanzis...</p>}
                </TabsContent>
              ))}

              {/* Custom categories content */}
              {customCategories.map((category) => (
                <TabsContent key={category.id} value={`custom-${category.id}`} id={`category-panel-${category.id}`} className="space-y-4 mt-0">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="text-2xl font-bold truncate">{category.name}</h2>
                      <Badge variant="secondary" className="shrink-0">
                        {category.cards.length}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button variant="outline" onClick={() => addAllCards(category.cards)}>
                        Adicionar Todos
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setCategoryToDelete({ id: category.id, name: category.name })}
                        aria-label={`Excluir categoria ${category.name}`}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-5 w-5" />
                      </Button>
                    </div>
                  </div>

                  <Accordion type="single" collapsible defaultValue={`add-library-${category.id}`} className="rounded-lg border px-4">
                    <AccordionItem value={`add-library-${category.id}`} className="border-b-0">
                      <AccordionTrigger className="py-4 hover:no-underline">
                        <span>
                          <span className="block font-semibold">Adicionar da biblioteca</span>
                          <span className="mt-1 block text-sm font-normal text-muted-foreground">
                            Pesquise por hanzi, pinyin ou significado.
                          </span>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="pb-4">
                        <div className="flex flex-col gap-3" aria-label={`Adicionar hanzi à categoria ${category.name}`}>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      <PinyinToneInput
                        ref={(input) => {
                          if (input) customCategorySearchInputRefs.current.set(category.id, input)
                          else customCategorySearchInputRefs.current.delete(category.id)
                        }}
                        trackNeutralToneForSearch
                        aria-label={`Buscar hanzi para adicionar à categoria ${category.name}`}
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={Boolean(customCategorySearchResults[category.id]?.length)}
                        aria-controls={customCategorySearchResults[category.id]?.length ? `category-search-results-${category.id}` : undefined}
                        aria-activedescendant={customCategorySearchResults[category.id]?.length && (customCategorySelectedIndex[category.id] ?? -1) >= 0 ? `category-search-result-${category.id}-${customCategorySelectedIndex[category.id]}` : undefined}
                        placeholder="Ex.: 水, shuǐ ou água"
                        value={customCategorySearch[category.id] ?? ""}
                        onValueChange={(value) => handleCustomCategorySearchChange(category.id, value)}
                        onKeyDown={(event) => handleCustomCategorySearchKeyDown(category.id, event)}
                        className={cn("pl-10", customCategorySearch[category.id] && "pr-10")}
                      />
                      {customCategorySearch[category.id] && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleCustomCategorySearchChange(category.id, "")}
                          aria-label={`Limpar busca da categoria ${category.name}`}
                          className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                        >
                          <X aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                    {(() => {
                      const query = (customCategorySearch[category.id] ?? "").trim()
                      const matches = customCategorySearchResults[category.id] ?? []
                      if (!query) return null
                      if (customCategorySearchLoading[category.id] && matches.length === 0) {
                        return <p className="text-sm text-muted-foreground">Buscando no catálogo completo...</p>
                      }
                      if (customCategorySearchError[category.id] && matches.length === 0) {
                        return <p className="text-sm text-destructive">Não foi possível concluir a busca.</p>
                      }
                      if (matches.length === 0) {
                        return <p className="text-sm text-muted-foreground">Nenhum hanzi encontrado na biblioteca.</p>
                      }

                      return (
                        <div className="flex flex-col gap-3">
                          <h4 className="font-semibold">Resultados da pesquisa</h4>
                          <ul
                            id={`category-search-results-${category.id}`}
                            role="listbox"
                            aria-label={`Resultados para a categoria ${category.name}`}
                            className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3"
                          >
                            {matches.map((entry, index) => {
                              const alreadyInCategory = category.cards.some((item) => item.hanzi === entry.character)
                              const isSelected = customCategorySelectedIndex[category.id] === index
                              return (
                                <li key={entry.character} role="presentation" className="min-w-0">
                                  <button
                                    id={`category-search-result-${category.id}-${index}`}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    aria-label={alreadyInCategory ? `${entry.character} já adicionado` : `Adicionar ${entry.character}`}
                                    disabled={alreadyInCategory}
                                    onClick={() => handleAddCustomCategoryResult(category.id, entry)}
                                    className={cn("flex min-h-16 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-left text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60", isSelected && "border-primary bg-primary/10 ring-1 ring-primary/50")}
                                  >
                                    <span className="flex min-w-0 items-center gap-2"><span className="hanzi-display text-2xl leading-none" lang="zh">{entry.character}</span>{entry.pinyin.length > 0 && <span className="truncate text-sm text-muted-foreground">{entry.pinyin.join(", ")}</span>}</span>
                                    {alreadyInCategory ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Plus aria-hidden="true" className="size-4 shrink-0" />}
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                          {customCategorySearchLoading[category.id] && <p className="text-sm text-muted-foreground">Carregando mais resultados...</p>}
                          {customCategorySearchError[category.id] && <p className="text-sm text-destructive">Não foi possível carregar mais resultados.</p>}
                          {customCategorySearchHasMore[category.id] && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={customCategorySearchLoading[category.id]}
                              onClick={() => loadMoreCustomCategoryResults(category.id)}
                            >
                              Carregar mais resultados
                            </Button>
                          )}
                        </div>
                      )
                    })()}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>

                  {renderCategoryCardGrid(category.cards, category.id)}
                </TabsContent>
              ))}
              {primaryView === "categories" && !activeTab.startsWith("custom-") && !activeTab.startsWith("preset-") && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Selecione uma categoria acima para ver os hanzis.
                </p>
              )}
            </div>
          </div>
        </Tabs>
          </section>
          <aside
            aria-label="Hanzis que serão adicionados"
            onDragOver={(event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = "copy"
              setDragOverCart(true)
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOverCart(false)
            }}
            onDrop={handleCartDrop}
            className={cn(
              "hidden rounded-xl border bg-card p-4 transition-colors lg:sticky lg:top-6 lg:block",
              draggingCards && "border-primary/60",
              dragOverCart && "border-primary bg-primary/5 ring-2 ring-primary/30",
            )}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">Hanzis que serão adicionados</h2>
                <p className="mt-1 text-sm text-muted-foreground">Arraste hanzis para cá ou selecione-os na biblioteca.</p>
              </div>
              <Badge variant="secondary" className="shrink-0">{selectedCards.length}</Badge>
            </div>
            {draggingCards && (
              <p className={cn("mb-3 rounded-lg border border-dashed border-primary/60 p-4 text-center text-sm font-medium text-primary", dragOverCart && "bg-primary/10")}>
                Solte aqui para adicionar os hanzis
              </p>
            )}
            {selectedCards.length === 0 ? (
              !draggingCards && <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">Sua seleção aparecerá aqui.</p>
            ) : (
              <ul className="flex max-h-72 flex-wrap gap-2 overflow-y-auto p-1" aria-label="Hanzis selecionados">
                {selectedCards.map((card) => (
                  <li
                    key={card.hanzi}
                    title={`${card.hanzi} · ${card.pinyin || "Leitura não cadastrada"} · ${card.meaning || "Significado não cadastrado"}`}
                    className="group relative flex size-12 shrink-0 items-center justify-center rounded-md border border-border bg-background text-2xl"
                  >
                    <span className="hanzi-display" lang="zh">{card.hanzi}</span>
                    <button
                      type="button"
                      onClick={() => removeCardFromCart(card.hanzi)}
                      aria-label={`Remover ${card.hanzi} da seleção`}
                      className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-100 shadow transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
                    >
                      <X aria-hidden="true" className="size-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button onClick={handleAddToFlashcards} disabled={selectedCards.length === 0} className="mt-4 w-full">
              <Plus data-icon="inline-start" />
              Criar flashcards
            </Button>
          </aside>
        </div>
      </main>

      {shiftSelectedCards.length > 0 && (
        <div className="fixed inset-x-0 bottom-5 z-50 hidden justify-center px-4 lg:flex">
          <div className="flex w-full max-w-2xl items-center justify-between gap-6 rounded-2xl border bg-background/95 px-5 py-3 shadow-xl backdrop-blur supports-[backdrop-filter]:bg-background/85">
            <p aria-live="polite" className="text-sm font-medium">
              {shiftSelectedCards.length} {shiftSelectedCards.length === 1 ? "hanzi selecionado" : "hanzis selecionados"}
            </p>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => setShiftSelectedCards([])}>
                Limpar seleção
              </Button>
              {batchHasCardsInCart && (
                <Button type="button" variant="outline" onClick={removeShiftSelectionFromList}>
                  <X data-icon="inline-start" />
                  Remover todos
                </Button>
              )}
              {batchHasCardsToAdd && (
                <Button type="button" onClick={addShiftSelectionToList}>
                  <Plus data-icon="inline-start" />
                  Adicionar todos
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pt-3 shadow-[0_-8px_24px_-18px_rgba(0,0,0,0.45)] backdrop-blur supports-[backdrop-filter]:bg-background/85 lg:hidden" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex w-full max-w-7xl items-center gap-3">
          <p aria-live="polite" className="min-w-0 flex-1 text-sm font-medium">
            {selectedCards.length} {selectedCards.length === 1 ? "hanzi selecionado" : "hanzis selecionados"}
          </p>
          <Button type="button" onClick={handleAddToFlashcards} disabled={selectedCards.length === 0} className="shrink-0">
            <Plus data-icon="inline-start" />
            Adicionar à lista
          </Button>
        </div>
      </footer>

      {/* Create custom category modal */}
      {selectedBroadHanzi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelectedBroadHanzi(null)}>
          <div role="dialog" aria-modal="true" aria-label={`Detalhes de ${selectedBroadHanzi.character}`} onClick={(event) => event.stopPropagation()} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border-2 border-border bg-card p-6 shadow-2xl">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="hanzi-display mb-2 text-6xl" lang="zh">{selectedBroadHanzi.character}</h2>
                <div className="text-sm text-muted-foreground">{selectedBroadHanzi.unicode}</div>
              </div>
              <button
                onClick={() => setSelectedBroadHanzi(null)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Fechar detalhes"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 text-sm">
              {selectedBroadHanzi.pinyin.length > 0 && (
                <div><span className="font-semibold">Pinyin:</span> {selectedBroadHanzi.pinyin.join(", ")}</div>
              )}
              {selectedBroadHanzi.meanings.length > 0 && (
                <div><span className="font-semibold">Significados:</span> {selectedBroadHanzi.meanings.join("; ")}</div>
              )}
              {selectedBroadHanzi.radical && (
                <div>
                  <span className="font-semibold">Radical:</span> {selectedBroadHanzi.radical}
                  {selectedBroadHanzi.radicalNumber !== undefined && ` (nº ${selectedBroadHanzi.radicalNumber})`}
                </div>
              )}
              {selectedBroadHanzi.strokeCounts && selectedBroadHanzi.strokeCounts.length > 0 ? (
                <div><span className="font-semibold">Traços:</span> {selectedBroadHanzi.strokeCounts.join(", ")}</div>
              ) : selectedBroadHanzi.strokeCount !== undefined ? (
                <div><span className="font-semibold">Traços:</span> {selectedBroadHanzi.strokeCount}</div>
              ) : null}
              {selectedBroadHanzi.simplified && selectedBroadHanzi.simplified.length > 0 && (
                <div><span className="font-semibold">Simplificado:</span> {selectedBroadHanzi.simplified.join(", ")}</div>
              )}
              {selectedBroadHanzi.traditional && selectedBroadHanzi.traditional.length > 0 && (
                <div><span className="font-semibold">Tradicional:</span> {selectedBroadHanzi.traditional.join(", ")}</div>
              )}
              <HanziStrokeOrder character={selectedBroadHanzi.character} />
              <Button
                type="button"
                className="w-full"
                disabled={isAlreadyAdded(selectedBroadHanzi.character)}
                variant={isAlreadyAdded(selectedBroadHanzi.character) || selectedCards.some((card) => card.hanzi === selectedBroadHanzi.character) ? "secondary" : "default"}
                onClick={() => {
                  const inCart = selectedCards.some((card) => card.hanzi === selectedBroadHanzi.character)
                  if (inCart) {
                    removeCardFromCart(selectedBroadHanzi.character)
                  } else {
                    addCardToFlashcards({
                      hanzi: selectedBroadHanzi.character,
                      pinyin: selectedBroadHanzi.pinyin.join(", "),
                      meaning: selectedBroadHanzi.meanings.join("; "),
                    })
                  }
                }}
              >
                {isAlreadyAdded(selectedBroadHanzi.character) || selectedCards.some((card) => card.hanzi === selectedBroadHanzi.character) ? <Check data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
                {isAlreadyAdded(selectedBroadHanzi.character) ? "Adicionado" : selectedCards.some((card) => card.hanzi === selectedBroadHanzi.character) ? "Adicionado à seleção" : "Adicionar à seleção"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog open={showCategoryModal} onOpenChange={setShowCategoryModal}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <div className="flex items-center justify-between gap-4">
              <DialogTitle>Nova categoria</DialogTitle>
              <DialogClose asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="Fechar">
                  <X />
                </Button>
              </DialogClose>
            </div>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              handleCreateCategory()
            }}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <label htmlFor="category-name" className="text-sm font-medium">
                Nome da categoria
              </label>
              <Input
                id="category-name"
                placeholder="Ex.: Vocabulário de viagem"
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
                autoFocus
              />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">Cancelar</Button>
              </DialogClose>
              <Button type="submit" disabled={!newCategoryName.trim()}>
                <FolderPlus data-icon="inline-start" />
                Criar categoria
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete custom category confirmation */}
      {categoryToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border-2 border-border rounded-xl p-8 max-w-md w-full shadow-2xl">
            <h3 className="text-2xl font-semibold mb-4">Excluir Categoria</h3>
            <p className="text-muted-foreground mb-2">
              Tem certeza que deseja excluir a categoria &quot;{categoryToDelete.name}&quot;?
            </p>
            <p className="text-sm text-muted-foreground mb-6">
              Os flashcards já adicionados aos seus estudos não serão removidos.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setCategoryToDelete(null)} className="flex-1 bg-transparent">
                Cancelar
              </Button>
              <Button variant="destructive" onClick={() => handleDeleteCategory(categoryToDelete.id)} className="flex-1">
                Excluir
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
