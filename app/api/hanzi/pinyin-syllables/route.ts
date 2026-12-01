import { NextResponse } from "next/server"

import { listHanziPinyinSyllables } from "@/lib/hanzi-character-data.server"

export const runtime = "nodejs"

export async function GET() {
  const syllables = await listHanziPinyinSyllables()
  return NextResponse.json({ syllables }, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  })
}
