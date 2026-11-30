import { NextRequest, NextResponse } from "next/server"

import { getHanziCharacter, listHanziCharacters, searchHanziCharacters } from "@/lib/hanzi-character-data.server"

export const runtime = "nodejs"

function optionalInteger(value: string | null): number | undefined {
  if (value === null || value === "") return undefined
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined
}

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  if (!body || typeof body !== "object" || !Array.isArray((body as { characters?: unknown }).characters)) {
    return NextResponse.json({ error: "A characters array is required" }, { status: 400 })
  }

  const characters = (body as { characters: unknown[] }).characters
  if (characters.length > 5000 || characters.some((character) =>
    typeof character !== "string" || Array.from(character).length < 1 || Array.from(character).length > 2,
  )) {
    return NextResponse.json({ error: "Invalid characters list" }, { status: 400 })
  }

  const entries = await Promise.all(
    [...new Set(characters as string[])].map((character) => getHanziCharacter(character)),
  )
  return NextResponse.json({
    characters: entries.filter((entry) => entry && entry.pinyin.length > 0 && entry.meanings.length > 0).map((entry) => ({
      character: entry!.character,
      pinyin: entry!.pinyin,
      meanings: entry!.meanings,
    })),
  }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } })
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const query = params.get("q")?.trim() ?? ""
  const requestedLimit = optionalInteger(params.get("limit")) ?? 50
  const limit = Math.max(1, Math.min(requestedLimit, 100))
  const offset = optionalInteger(params.get("offset")) ?? 0
  const radicalNumber = optionalInteger(params.get("radical") ?? params.get("radicalNumber"))
  const strokeCount = optionalInteger(params.get("strokeCount"))

  if (!query) {
    const characters = await listHanziCharacters({ limit, offset })
    const hasMore = characters.length > limit
    const results = characters.slice(0, limit).map((entry) => ({
      character: entry.character,
      unicode: entry.unicode,
      pinyin: entry.pinyin,
      meanings: entry.meanings,
      radical: entry.radical,
      radicalNumber: entry.radicalNumber,
      strokeCount: entry.strokeCount,
      strokeCounts: entry.strokeCounts,
      simplified: entry.simplified,
      traditional: entry.traditional,
    }))
    return NextResponse.json({ results, hasMore }, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" },
    })
  }

  const matches = await searchHanziCharacters({ query, limit: Math.min(limit + 1, 100), offset, radicalNumber, strokeCount })
  const hasMore = matches.length > limit
  const results = matches.slice(0, limit).map(({
    character,
    unicode,
    pinyin,
    meanings,
    radical,
    radicalNumber,
    strokeCount,
    strokeCounts,
    simplified,
    traditional,
  }) => ({
    character,
    unicode,
    pinyin,
    meanings,
    radical,
    radicalNumber,
    strokeCount,
    strokeCounts,
    simplified,
    traditional,
  }))
  return NextResponse.json(
    { results, hasMore },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } },
  )
}
