import { type NextRequest, NextResponse } from "next/server"

function formatarNumeroBrasil(numero: string): string {
  let num = numero.replace(/\D/g, "")
  if (num.length > 11 && num.startsWith("55")) {
    num = num.substring(2)
  }
  if (num.length === 11) {
    return num.replace(/^(\d{2})(\d{1})(\d{4})(\d{4})$/, "($1) $2 $3-$4")
  } else if (num.length === 10) {
    return num.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3")
  }
  return num
}

function urlDeImagemValida(str: string | null | undefined): boolean {
  if (typeof str !== "string") return false
  const s = str.trim()
  if (s.startsWith("data:image/")) {
    const partes = s.split(",")
    return partes.length >= 2 && partes[1].length > 100
  }
  return /^https?:\/\//i.test(s)
}

const unicodeMap: Record<string, string> = {
  "0": "\u200B",
  "1": "\u200C",
  "2": "\u200D",
  "3": "\u2060",
  "4": "\uFEFF",
  "5": "\u180E",
  "6": "\u2061",
  "7": "\u2062",
  "8": "\u2063",
  "9": "\u2064",
  a: "\u206A",
  b: "\u206B",
  c: "\u206C",
  d: "\u206D",
  e: "\u206E",
  f: "\u206F",
}

function encode(text: string): string {
  return text.replace(/[0-9a-f]/g, (char) => unicodeMap[char] || char)
}

const cache = new Map<string, { result: any; timestamp: number }>()
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

const phoneNumbers = ["5511999999999", "5521988888888", "5531977777777", "5541966666666", "5551955555555"]

export async function POST(request: NextRequest) {
  const placeholder = "https://i.postimg.cc/gcNd6QBM/img1.jpg"

  const fallbackPayload = {
    success: true,
    data: {
      hasFoto: false,
      foto: placeholder,
      displayName: "Perfil do whatsapp",
      placeholder: true,
    },
  }

  try {
    const { phone, countryCode, fmt } = await request.json()

    if (!phone) {
      return NextResponse.json(
        { success: false, error: "Phone number is required" },
        {
          status: 400,
          headers: { "Access-Control-Allow-Origin": "*" },
        },
      )
    }

    const numeroDigits = phone.replace(/\D/g, "")
    const numFmt = formatarNumeroBrasil(countryCode + numeroDigits)

    console.log("[v0] Iniciando busca para número:", numeroDigits)
    console.log("[v0] Número formatado:", numFmt)
    console.log("[v0] Número codificado:", encode(numeroDigits))

    if (!numeroDigits) {
      console.warn("[v0] Número vazio após limpeza")
      return NextResponse.json(fallbackPayload, {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
      })
    }

    const fullPhone = countryCode + numeroDigits
    const cached = cache.get(fullPhone)
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      console.log("[v0] Returning cached WhatsApp photo")
      return NextResponse.json(
        {
          success: true,
          data: cached.result,
        },
        {
          status: 200,
          headers: { "Access-Control-Allow-Origin": "*" },
        },
      )
    }

    const urlProfile = `https://whatsapp-data.p.rapidapi.com/wspicture?phone=${fullPhone}`
    // urlProfile = randomizePhoneNumberIfNecessary(urlProfile, phoneNumbers)

    console.log("[v0] URL da requisição:", urlProfile)

    const response = await fetch(urlProfile, {
      method: "GET",
      headers: {
        "X-RapidAPI-Key": "663753efb4mshcbbdde11e811789p149069jsnd73bd1ba7a71",
        "X-RapidAPI-Host": "whatsapp-data.p.rapidapi.com",
      },
      signal: AbortSignal.timeout?.(10_000),
    })

    console.log("[v0] Status backend:", response.status)

    if (response.status === 429) {
      console.log("[v0] Rate limit exceeded, returning fallback")
      return NextResponse.json(fallbackPayload, {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
      })
    }

    if (!response.ok) {
      console.error("[v0] RapidAPI returned status:", response.status)
      return NextResponse.json(fallbackPayload, {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
      })
    }

    const responseText = await response.text()

    let fotoFinal = placeholder
    let hasFoto = false

    if (urlDeImagemValida(responseText)) {
      fotoFinal = responseText.trim()
      hasFoto = true
      console.log("[v0] Foto válida encontrada")
    } else {
      console.log("[v0] Sem foto válida; mantendo placeholder")
    }

    const resultData = {
      hasFoto,
      foto: fotoFinal,
      displayName: "Perfil do whatsapp",
      placeholder: !hasFoto,
    }

    cache.set(fullPhone, {
      result: resultData,
      timestamp: Date.now(),
    })

    if (cache.size > 100) {
      const oldestKey = Array.from(cache.entries()).sort((a, b) => a[1].timestamp - b[1].timestamp)[0][0]
      cache.delete(oldestKey)
    }

    return NextResponse.json(
      {
        success: true,
        data: resultData,
      },
      {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
      },
    )
  } catch (err) {
    console.error("[v0] Error fetching WhatsApp photo:", err)
    return NextResponse.json(fallbackPayload, {
      status: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
    })
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  })
}
