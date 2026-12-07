"use client"

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react"
import Image from "next/image"
import { useSwipeable } from "react-swipeable"
import { ArrowLeft, ArrowRight, HelpCircle, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { HanziDrawing } from "@/components/hanzi-drawing"
import { TutorialOverlay } from "@/components/tutorial-overlay"
import { primaryMeaning, splitMeanings, type Flashcard, type ReadingFormat, type StudyMode as StudyModeType, type StudyResults } from "@/lib/flashcard"
import type { HanziCharacterSearchResult } from "@/lib/hanzi-character"

type Props = {
  flashcards: Flashcard[]
  quizPool: QuizEntry[]
  onComplete: (results: StudyResults) => void
  onBack: () => void
  darkMode: boolean
  studyMode: StudyModeType
  readingFormat: ReadingFormat
  showMeaningPinyin: boolean
}

const shuffle = <T,>(items: T[]) => [...items].sort(() => Math.random() - 0.5)
const normalize = (value: string) => value.trim().toLocaleLowerCase()
const readings = (value: string) => value.split(/[,;，]/).map((part) => part.trim()).filter(Boolean)

type QuizEntry = Pick<HanziCharacterSearchResult, "character" | "pinyin" | "meanings">
const UNKNOWN_ANSWER = "__unknown_answer__"

export function StudyMode({ flashcards, quizPool: pool, onComplete, studyMode, readingFormat, showMeaningPinyin }: Props) {
  const [cards] = useState<Flashcard[]>(() => shuffle(flashcards))
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [correct, setCorrect] = useState<Flashcard[]>([])
  const [incorrect, setIncorrect] = useState<Flashcard[]>([])
  const [exit, setExit] = useState<"left" | "right" | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [drawing, setDrawing] = useState<string | null>(null)
  const [typedDrawing, setTypedDrawing] = useState("")
  const [showTutorial, setShowTutorial] = useState(false)
  const [showQuit, setShowQuit] = useState(false)
  const locked = useRef(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const isQuiz = studyMode === "meaning" || (studyMode === "reading" && readingFormat === "quiz")

  useEffect(() => {
    const timer = setTimeout(() => {
      if (studyMode === "reading" && readingFormat === "flashcard" && !localStorage.getItem("hanzi-tutorial-seen")) setShowTutorial(true)
    }, 0)
    return () => clearTimeout(timer)
  }, [studyMode, readingFormat])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const card = cards[index]
  const answer = card ? (studyMode === "meaning" ? primaryMeaning(card.meaning) : readings(card.pinyin)[0] ?? "") : ""
  const options = useMemo(() => {
    if (!isQuiz || !card || !pool || !answer) return []
    const excluded = new Set((studyMode === "meaning" ? splitMeanings(card.meaning) : readings(card.pinyin)).map(normalize))
    const candidates = pool.flatMap((entry) => studyMode === "meaning" ? [primaryMeaning(entry.meanings.join("; "))] : entry.pinyin)
      .map((value) => value.trim())
      .filter((value) => value && !excluded.has(normalize(value)) && (studyMode === "meaning" ? value.length <= 60 && !/^\(|surname/i.test(value) && !/\p{Script=Han}/u.test(value) : /^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/i.test(value)))
    const unique = [...new Map(candidates.map((value) => [normalize(value), value])).values()]
    return shuffle([answer, ...shuffle(unique).slice(0, 3)])
  }, [isQuiz, card, pool, answer, studyMode])

  const finishCard = (isCorrect: boolean) => {
    if (locked.current || !card) return
    locked.current = true
    setExit(isCorrect ? "right" : "left")
    const nextCorrect = isCorrect ? [...correct, card] : correct
    const nextIncorrect = isCorrect ? incorrect : [...incorrect, card]
    timers.current.push(setTimeout(() => {
      if (index + 1 >= cards.length) {
        onComplete({ correct: nextCorrect, incorrect: nextIncorrect, unstudied: [] })
      } else {
        setCorrect(nextCorrect)
        setIncorrect(nextIncorrect)
        setIndex(index + 1)
        setFlipped(false)
        setSelected(null)
        setDrawing(null)
        setTypedDrawing("")
        setExit(null)
        locked.current = false
      }
    }, 350))
  }
  const selectOption = (option: string) => {
    if (selected || locked.current) return
    setSelected(option)
    setFlipped(true)
    timers.current.push(setTimeout(() => finishCard(option === answer), 1800))
  }
  const swipeHandlers = useSwipeable({
    onSwipedLeft: () => { if (!isQuiz && flipped) finishCard(false) },
    onSwipedRight: () => { if (!isQuiz && flipped) finishCard(true) },
    onTap: () => { if (studyMode === "reading" && !isQuiz && !flipped) setFlipped(true) },
    trackMouse: true,
  })
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.isComposing || event.keyCode === 229 || showTutorial || showQuit) return
    if (event.code === "Escape" && !selected && !exit) { setShowQuit(true); return }
    const target = event.target as HTMLElement | null
    if (target?.closest("input, textarea, select") || (target?.closest("button") && event.code === "Space")) return
    if (isQuiz && !selected && !exit && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      const choice = Number(event.key)
      if (choice >= 1 && choice <= 4 && options.length === 4) { event.preventDefault(); selectOption(options[choice - 1]); return }
      if (choice === 5) { event.preventDefault(); selectOption(UNKNOWN_ANSWER); return }
    }
    if (!isQuiz && studyMode === "reading" && event.code === "Space" && !flipped) { event.preventDefault(); setFlipped(true) }
    else if (!isQuiz && flipped && event.code === "ArrowRight") finishCard(true)
    else if (!isQuiz && flipped && event.code === "ArrowLeft") finishCard(false)
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKey(event)
    window.addEventListener("keydown", listener)
    return () => window.removeEventListener("keydown", listener)
  }, [])

  if (!card) return <div className="p-6">Carregando...</div>
  const missingOptions = isQuiz && pool && options.length < 4
  return <div className="flex min-h-screen flex-col bg-background text-foreground">
    {showTutorial && <TutorialOverlay studyMode="reading" onClose={() => { setShowTutorial(false); localStorage.setItem("hanzi-tutorial-seen", "true") }} />}
    {showQuit && <div role="dialog" aria-modal="true" aria-labelledby="quit-title" className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-4"><div className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-border bg-card p-6 text-card-foreground"><h2 id="quit-title" className="text-xl font-semibold">Encerrar estudo?</h2><p className="text-muted-foreground">Seu progresso até aqui será salvo.</p><div className="flex gap-3"><Button variant="outline" className="flex-1" onClick={() => setShowQuit(false)}>Continuar estudando</Button><Button variant="destructive" className="flex-1" onClick={() => onComplete({ correct, incorrect, unstudied: cards.slice(index) })}>Encerrar</Button></div></div></div>}
    <header className="border-b border-border"><div className="container mx-auto flex items-center justify-between px-4 py-4"><div>{!isQuiz && studyMode === "reading" && <Button variant="ghost" size="sm" onClick={() => setShowTutorial(true)}><HelpCircle aria-hidden="true" /> Como utilizar?</Button>}</div><p className="text-sm text-muted-foreground">{index + 1} / {cards.length}</p><Button variant="ghost" size="sm" disabled={!!selected || !!exit} onClick={() => setShowQuit(true)}>Encerrar</Button></div></header>
    <main className="flex flex-1 flex-col items-center justify-center gap-5 p-4">
      <div className={`flex w-full items-center justify-center gap-3 ${studyMode === "writing" && flipped ? "max-w-3xl" : "max-w-md"}`}>
        <div className="w-full" style={{ perspective: "1200px" }}>
          <div className="relative h-96 w-full transition-transform duration-300" style={{ transform: exit === "left" ? "translateX(-150%) rotate(-20deg)" : exit === "right" ? "translateX(150%) rotate(20deg)" : undefined }}>
            <div {...(studyMode === "reading" && !isQuiz ? swipeHandlers : {})} className="relative h-full w-full" style={{ transformStyle: "preserve-3d", transition: "transform 0.6s", transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}>
              <div aria-hidden={flipped} inert={flipped} className="absolute inset-0 flex flex-col items-center justify-center gap-5 rounded-xl border-2 border-border bg-card p-5 text-card-foreground shadow-xl" style={{ backfaceVisibility: "hidden" }}>
                {studyMode === "writing" ? <><p className="text-2xl font-semibold text-primary">{card.pinyin}</p><HanziDrawing key={index} onChange={setDrawing} /><label className="text-center text-sm text-muted-foreground">Ou digite o caractere para comparar <input value={typedDrawing} onChange={(event) => setTypedDrawing(event.target.value)} maxLength={8} className="ml-2 w-20 rounded border border-border bg-background px-2 py-1 text-center text-foreground" /></label></> : <><span lang="zh" className="hanzi-display text-8xl">{card.hanzi}</span>{studyMode === "meaning" && showMeaningPinyin && <span className="text-xl text-primary">{card.pinyin}</span>}{!isQuiz && <button type="button" onClick={() => setFlipped(true)} className="flex items-center gap-2 text-sm text-muted-foreground"><RotateCw aria-hidden="true" className="size-4" /> Toque ou pressione Espaço para revelar</button>}</>}
              </div>
              <div aria-hidden={!flipped} inert={!flipped} className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-xl border-2 border-primary bg-card p-5 text-center text-card-foreground shadow-xl" style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}><span lang="zh" className="hanzi-display text-7xl">{card.hanzi}</span>{card.pinyin && <span className="text-2xl font-semibold text-primary">{card.pinyin}</span>}{studyMode === "meaning" && <span className="text-lg">{primaryMeaning(card.meaning)}</span>}</div>
            </div>
          </div>
        </div>
        {studyMode === "writing" && flipped && <div className="flex h-96 w-full animate-in fade-in slide-in-from-left-8 duration-500 flex-col items-center justify-center gap-4 rounded-xl border-2 border-border bg-card p-4 text-card-foreground shadow-xl" style={{ animationDelay: "600ms", animationFillMode: "backwards" }}><p className="text-sm font-medium">Seu desenho</p>{drawing ? <Image src={drawing} alt="Seu desenho para comparação" width={600} height={600} unoptimized className="w-full max-w-64" /> : <span lang="zh" className="hanzi-display text-7xl">{typedDrawing}</span>}</div>}
      </div>
      <div className="flex w-full max-w-md flex-col gap-3">
        {isQuiz ? <><p className="text-center text-sm text-muted-foreground">{studyMode === "meaning" ? "Qual é o significado principal?" : "Qual é o pinyin?"}</p>{missingOptions ? <p className="text-center text-sm text-destructive">Não há alternativas suficientes para este card.</p> : <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label="Alternativas">{options.map((option, optionIndex) => <Button key={option} type="button" variant="outline" disabled={selected !== null} onClick={() => selectOption(option)} className={`h-auto min-h-12 whitespace-normal text-center disabled:opacity-100 ${selected && option === answer ? "border-quiz-correct bg-quiz-correct text-quiz-feedback-foreground dark:border-quiz-correct dark:bg-quiz-correct" : selected === option ? "border-quiz-incorrect bg-quiz-incorrect text-quiz-feedback-foreground dark:border-quiz-incorrect dark:bg-quiz-incorrect" : ""}`}><span aria-hidden="true" className="font-semibold">{optionIndex + 1}.</span> {option}{selected && option === answer && <span className="sr-only"> — resposta correta</span>}{selected === option && option !== answer && <span className="sr-only"> — resposta incorreta</span>}</Button>)}</div>}<Button type="button" variant="outline" disabled={selected !== null} onClick={() => selectOption(UNKNOWN_ANSWER)} className={`h-12 disabled:opacity-100 ${selected === UNKNOWN_ANSWER ? "border-quiz-incorrect bg-quiz-incorrect text-quiz-feedback-foreground dark:border-quiz-incorrect dark:bg-quiz-incorrect" : ""}`}><span aria-hidden="true" className="font-semibold">5.</span> Não sei</Button>{selected && <p role="status" className="text-center font-semibold">{selected === answer ? "Você acertou!" : selected === UNKNOWN_ANSWER ? `Você não soube. Resposta: ${answer}` : `Você errou. Resposta: ${answer}`}</p>}<p className="text-center text-sm text-muted-foreground">Use as teclas 1 a 4 para responder ou 5 para não sei.</p></> : studyMode === "writing" && !flipped ? <Button className="h-14" disabled={!drawing && !typedDrawing.trim()} onClick={() => setFlipped(true)}>Pronto!</Button> : <div className="flex gap-3"><Button variant="destructive" className="h-14 flex-1" disabled={!flipped || !!exit} onClick={() => finishCard(false)}><ArrowLeft aria-hidden="true" /> Errei</Button><Button className="h-14 flex-1" disabled={!flipped || !!exit} onClick={() => finishCard(true)}>Acertei <ArrowRight aria-hidden="true" /></Button></div>}
        <Button variant="outline" onClick={() => setShowQuit(true)} disabled={!!selected || !!exit}>Encerrar estudo (ESC)</Button>
        {!isQuiz && <p className="text-center text-sm text-muted-foreground">{studyMode === "writing" ? "Compare seu desenho e avalie sua resposta." : "Espaço para virar · ← errei · → acertei"}</p>}
      </div>
    </main>
  </div>
}
