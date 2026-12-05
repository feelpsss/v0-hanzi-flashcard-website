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
