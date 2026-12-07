export type StudyMode = "reading" | "writing" | "meaning"
export type ReadingFormat = "flashcard" | "quiz"

export function splitMeanings(meaning: string): string[] {
  return meaning.split(/[;,]/).map((value) => value.trim()).filter(Boolean)
}

export function primaryMeaning(meaning: string): string {
  return splitMeanings(meaning)[0] ?? ""
}

export interface Flashcard {
  hanzi: string
  pinyin: string
  meaning: string
  id?: number
}

export interface FlashcardCategory {
  id: string
  name: string
  cards: Flashcard[]
}

export interface StudyResults {
  correct: Flashcard[]
  incorrect: Flashcard[]
  unstudied: Flashcard[]
}
