import { HomePage } from "@/components/home-page"
import { getHanziCharacter } from "@/lib/hanzi-character-data.server"
import { HANZI_CATALOG_REFERENCES } from "@/lib/hanzi-data"

export default async function Page() {
  const characters = [...new Set([...HANZI_CATALOG_REFERENCES.aulas, ...HANZI_CATALOG_REFERENCES.hsk1, ...HANZI_CATALOG_REFERENCES.hsk2])]
  const entries = await Promise.all(characters.map((character) => getHanziCharacter(character)))
  const quizPool = entries.flatMap((entry) => entry && entry.pinyin.length > 0 && entry.meanings.length > 0
    ? [{ character: entry.character, pinyin: entry.pinyin, meanings: entry.meanings }]
    : [])

  return <HomePage quizPool={quizPool} />
}
