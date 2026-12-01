"use client"

import { forwardRef, useImperativeHandle, useMemo, useRef } from "react"
import type { ComponentPropsWithoutRef, KeyboardEvent } from "react"
import useSWR from "swr"

import { Input } from "@/components/ui/input"

const fetcher = async (url: string): Promise<{ syllables: string[] }> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error("Não foi possível carregar as sílabas de pinyin.")
  return response.json()
}

const tones = [1, 2, 3, 4, 5] as const
const neutralToneMarker = "\u20635"

function getVisibleValue(value: string): string {
  return value.endsWith(neutralToneMarker) ? value.slice(0, -neutralToneMarker.length) : value
}
const toneMarks: Record<string, string[]> = {
  a: ["ā", "á", "ǎ", "à"],
  e: ["ē", "é", "ě", "è"],
  i: ["ī", "í", "ǐ", "ì"],
  o: ["ō", "ó", "ǒ", "ò"],
  u: ["ū", "ú", "ǔ", "ù"],
  ü: ["ǖ", "ǘ", "ǚ", "ǜ"],
}

function normalizeSyllable(value: string): string {
  return value.toLocaleLowerCase().replaceAll("u:", "v").replaceAll("ü", "v")
}

function displayTone(syllable: string, tone: number): string {
  const normalized = syllable.toLocaleLowerCase().replaceAll("v", "ü").replaceAll("u:", "ü")
  if (tone === 5) return normalized

  let vowelIndex = normalized.indexOf("a")
  if (vowelIndex < 0) vowelIndex = normalized.indexOf("e")
  if (vowelIndex < 0) vowelIndex = normalized.indexOf("ou")
  if (vowelIndex >= 0 && normalized.slice(vowelIndex, vowelIndex + 2) === "ou") {
    return `${normalized.slice(0, vowelIndex)}ō${normalized.slice(vowelIndex + 2)}`.replace("ō", toneMarks.o[tone - 1])
  }
  if (vowelIndex < 0) {
    for (let index = normalized.length - 1; index >= 0; index -= 1) {
      if (normalized[index] in toneMarks) {
        vowelIndex = index
        break
      }
    }
  }
  if (vowelIndex < 0) return normalized

  const vowel = normalized[vowelIndex]
  return `${normalized.slice(0, vowelIndex)}${toneMarks[vowel][tone - 1]}${normalized.slice(vowelIndex + 1)}`
}

function convertNumericTone(value: string, caret: number) {
  const prefix = value.slice(0, caret)
  const match = /([a-züv:]+)([1-5])$/i.exec(prefix)
  if (!match) return null
  const syllableStart = caret - match[0].length
  const tonedSyllable = displayTone(match[1], Number(match[2]))
  return {
    value: `${value.slice(0, syllableStart)}${tonedSyllable}${value.slice(caret)}`,
    caret: syllableStart + tonedSyllable.length,
  }
}

function getActiveSyllable(value: string, caret: number) {
  const prefix = value.slice(0, caret)
  const match = /([a-züv]+)$/i.exec(prefix)
  if (!match) return null
  const syllable = match[1].toLocaleLowerCase()
  return { syllable, start: caret - match[1].length, end: caret }
}

type PinyinToneInputProps = Omit<ComponentPropsWithoutRef<typeof Input>, "onChange" | "onKeyDown" | "value"> & {
  value: string
  onValueChange: (value: string) => void
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
  trackNeutralToneForSearch?: boolean
}

export const PinyinToneInput = forwardRef<HTMLInputElement, PinyinToneInputProps>(function PinyinToneInput(
  { value, onValueChange, onKeyDown, trackNeutralToneForSearch = false, ...inputProps },
  forwardedRef,
) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { data } = useSWR("/api/hanzi/pinyin-syllables", fetcher)
  useImperativeHandle(forwardedRef, () => inputRef.current as HTMLInputElement)

  const visibleValue = getVisibleValue(value)
  const caret = inputRef.current?.selectionStart ?? visibleValue.length
  const active = getActiveSyllable(visibleValue, caret)
  const knownSyllables = useMemo(() => new Set((data?.syllables ?? []).map(normalizeSyllable)), [data?.syllables])
  const toneAlreadySelected = Boolean(active && /[1-5]/.test(value[active.end] ?? ""))
  const canSuggestTones = Boolean(active && !toneAlreadySelected && knownSyllables.has(normalizeSyllable(active.syllable)))

  const applyTone = (tone: number) => {
    if (!active) return
    const tonedSyllable = displayTone(active.syllable, tone)
    const nextValue = `${visibleValue.slice(0, active.start)}${tonedSyllable}${visibleValue.slice(active.end)}`
    onValueChange(trackNeutralToneForSearch && tone === 5 ? `${nextValue}${neutralToneMarker}` : nextValue)
    requestAnimationFrame(() => {
      const nextCaret = active.start + tonedSyllable.length
      inputRef.current?.focus()
      inputRef.current?.setSelectionRange(nextCaret, nextCaret)
    })
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (canSuggestTones && /^[1-5]$/.test(event.key)) {
      event.preventDefault()
      applyTone(Number(event.key))
      return
    }
    onKeyDown?.(event)
  }

  return (
    <div className="relative w-full">
      <Input
        {...inputProps}
        ref={inputRef}
        value={visibleValue}
        onChange={(event) => {
          const inputValue = event.target.value
          const converted = convertNumericTone(inputValue, event.target.selectionStart ?? inputValue.length)
          if (!converted) {
            onValueChange(inputValue)
            return
          }
          onValueChange(converted.value)
          requestAnimationFrame(() => inputRef.current?.setSelectionRange(converted.caret, converted.caret))
        }}
        onKeyDown={handleKeyDown}
      />
      {canSuggestTones && active && (
        <div
          role="group"
          aria-label={`Escolher tom para ${active.syllable}`}
          className="absolute bottom-[calc(100%+0.5rem)] left-0 z-20 flex max-w-full flex-wrap items-center gap-1 rounded-lg border bg-popover p-2 text-popover-foreground shadow-md"
        >
          <span className="px-1 text-xs text-muted-foreground">Tons de {active.syllable}</span>
          {tones.map((tone) => (
            <button
              key={tone}
              type="button"
              aria-label={`Tom ${tone}: ${displayTone(active.syllable, tone)}`}
              title={`Pressione ${tone}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => applyTone(tone)}
              className="min-w-11 rounded-md px-2 py-1 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {displayTone(active.syllable, tone)} <span className="text-xs text-muted-foreground">{tone}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
})

PinyinToneInput.displayName = "PinyinToneInput"
