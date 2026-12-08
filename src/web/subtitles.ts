// MASTER Web — Legendas: importar TXT/SRT e distribuir frases.
// No app Windows a legenda vinha do OCR (tesseract.js pt-BR). Na web o OCR
// por tesseract.js exigiria baixar o modelo de idioma em runtime; por isso a
// versão web trabalha com legenda digitada ou importada de arquivo TXT/SRT
// (implementado de verdade aqui) — ver README.md, seção "OCR e legendas".
import type { TextStyle } from './types'

export interface SubtitleLine {
  index: number
  start: number | null // segundos (null no TXT simples)
  end: number | null
  text: string
}

function parseSrtTime(t: string): number | null {
  const m = t.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/)
  if (!m) return null
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000
}

/** Lê o conteúdo de um arquivo .srt e devolve as falas. */
export function parseSrt(content: string): SubtitleLine[] {
  const lines: SubtitleLine[] = []
  const blocks = content.replace(/\r\n/g, '\n').split(/\n\s*\n/)
  for (const block of blocks) {
    const parts = block.trim().split('\n')
    if (parts.length < 2) continue
    const timeIdx = parts.findIndex((p) => p.includes('-->'))
    if (timeIdx === -1) continue
    const [a, b] = parts[timeIdx].split('-->')
    const text = parts.slice(timeIdx + 1).join(' ').trim()
    if (!text) continue
    lines.push({ index: lines.length, start: parseSrtTime(a), end: parseSrtTime(b), text })
  }
  return lines
}

/** Lê um TXT simples: uma frase por linha (linhas vazias ignoradas). */
export function parseTxt(content: string): SubtitleLine[] {
  return content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((text, i) => ({ index: i, start: null, end: null, text }))
}

/** Detecta o formato pelo nome/extensão e faz o parse. */
export function parseSubtitleFile(name: string, content: string): SubtitleLine[] {
  return /\.srt$/i.test(name) ? parseSrt(content) : parseTxt(content)
}

/**
 * Distribui as falas entre os vídeos do lote (round-robin) e devolve um
 * TextStyle por fala, no padrão visual do MASTER (centralizado, contorno,
 * sombra). É o equivalente web de "Legenda detectada (OCR)" do app enviado.
 */
export function distributeCaptions(
  lines: SubtitleLine[],
  clipCount: number,
  base: Omit<TextStyle, 'text'>
): TextStyle[][] {
  const perClip: TextStyle[][] = Array.from({ length: Math.max(1, clipCount) }, () => [])
  lines.forEach((line, i) => {
    perClip[i % perClip.length].push({ ...base, text: line.text })
  })
  return perClip
}

export const DEFAULT_CAPTION_STYLE: Omit<TextStyle, 'text'> = {
  fontSize: 64,
  color: '#FFFFFF',
  outlineColor: '#000000',
  shadowColor: '#000000',
  backgroundColor: null,
  align: 2,
  verticalPos: 50,
  bold: true,
  outline: 3,
  shadow: 2,
  fadeInMs: 300,
  fadeOutMs: 300
}
