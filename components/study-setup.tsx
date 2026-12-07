"use client"

import { useId } from "react"
import { Button } from "@/components/ui/button"
import type { Flashcard, StudyMode, ReadingFormat } from "@/lib/flashcard"

type Props = {
  cards: Flashcard[]
  step: 1 | 2
  onStepChange: (step: 1 | 2) => void
  mode: StudyMode | null
  onModeChange: (mode: StudyMode) => void
  format: ReadingFormat
  onFormatChange: (format: ReadingFormat) => void
  showPinyin: boolean
  onShowPinyinChange: (value: boolean) => void
}

export function StudySetup({ cards, step, onStepChange, mode, onModeChange, format, onFormatChange, showPinyin, onShowPinyinChange }: Props) {
  const formatName = useId()
  return <div className="flex flex-col gap-4">
    <div className="flex gap-2" aria-label="Passos da preparação">
      <button type="button" onClick={() => onStepChange(1)} aria-current={step === 1 ? "step" : undefined} className={`flex flex-1 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm ${step === 1 ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"}`}><span className="font-semibold">1</span> Hanzis</button>
      <button type="button" disabled={cards.length === 0} onClick={() => onStepChange(2)} aria-current={step === 2 ? "step" : undefined} className={`flex flex-1 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm disabled:opacity-50 ${step === 2 ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"}`}><span className="font-semibold">2</span> Modo</button>
    </div>
    {step === 1 ? <div className="flex flex-col gap-3"><div><h3 className="font-semibold">Adicione hanzis para estudar</h3><p className="text-sm text-muted-foreground">Escolha os hanzis usando as opções de adição.</p></div><Button type="button" variant="outline" disabled={cards.length === 0} onClick={() => onStepChange(2)}>Continuar para o modo de estudo</Button></div> : <div className="flex flex-col gap-3"><div><h3 className="font-semibold">Selecione o modo de estudo</h3><p className="text-sm text-muted-foreground">Escolha como deseja praticar seus hanzis.</p></div>
      <div role="group" aria-label="Modo de estudo" className="flex flex-col gap-2">
        {([['reading', 'Reconhecer caracteres', 'Identifique a pronúncia'], ['writing', 'Escrever caracteres', 'Pratique o desenho dos hanzis'], ['meaning', 'Entender significados', 'Associe o caractere ao significado']] as const).map(([value, label, description]) => <button key={value} type="button" onClick={() => onModeChange(value)} aria-pressed={mode === value} className={`rounded-lg border px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${mode === value ? "border-primary bg-primary/10 text-foreground" : "border-border bg-background text-foreground hover:bg-accent"}`}><span className="block text-sm font-medium">{label}</span><span className="block text-sm text-muted-foreground">{description}</span></button>)}
      </div>
      {mode === "reading" && <fieldset className="flex flex-col gap-2"><legend className="text-sm font-medium">Formato</legend><div className="flex gap-4 text-sm"><label className="flex items-center gap-2"><input type="radio" name={formatName} checked={format === "flashcard"} onChange={() => onFormatChange("flashcard")} /> Flashcard</label><label className="flex items-center gap-2"><input type="radio" name={formatName} checked={format === "quiz"} onChange={() => onFormatChange("quiz")} /> Quiz</label></div></fieldset>}
      {mode === "meaning" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showPinyin} onChange={(event) => onShowPinyinChange(event.target.checked)} /> Mostrar pinyin junto ao caractere</label>}
    </div>}
  </div>
}

export function studySetupError(cards: Flashcard[], mode: StudyMode | null, format: ReadingFormat): string | null {
  if (!cards.length || !mode) return null
  if ((mode === "writing" || (mode === "reading" && format === "quiz")) && cards.some((card) => !card.pinyin?.trim())) return "Alguns hanzis não têm pinyin. Remova-os ou escolha outro modo."
  if (mode === "meaning" && cards.some((card) => !card.meaning?.trim())) return "Alguns hanzis não têm significado. Remova-os ou escolha outro modo."
  return null
}
