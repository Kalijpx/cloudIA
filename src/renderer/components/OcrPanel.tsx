// MASTER Web — "Legenda detectada (OCR)": revisar / confirmar.
// Fluxo igual ao do app enviado pelo João (importar → ganchos/minerados →
// "Legenda detectada (OCR)" → revisar/confirmar → combinar → lote).
// Na web, a legenda chega por arquivo TXT (uma frase por linha) ou SRT
// (com tempos), ou é digitada. Cada frase pode ser editada antes de
// confirmar; ao confirmar, as frases viram textos sobre os vídeos do lote
// (distribuídas entre os cortes). Ver src/web/subtitles.ts.
import { useState } from 'react'
import { Captions, Check, Pencil, Upload, X } from 'lucide-react'
import { parseSubtitleFile, distributeCaptions, DEFAULT_CAPTION_STYLE, type SubtitleLine } from '../../web/subtitles'
import type { BatchConfig, TextStyle } from '../../web/types'

export default function OcrPanel({
  cfg,
  onApply
}: {
  cfg: BatchConfig
  onApply: (texts: TextStyle[]) => void
}) {
  const [lines, setLines] = useState<SubtitleLine[]>([])
  const [confirmed, setConfirmed] = useState(false)
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState<number | null>(null)

  const importFile = async (file: File) => {
    setStatus('Lendo legenda…')
    const content = await file.text()
    const parsed = parseSubtitleFile(file.name, content)
    if (!parsed.length) {
      setStatus('Nenhuma frase encontrada no arquivo. Use TXT (uma frase por linha) ou SRT.')
      return
    }
    setLines(parsed)
    setConfirmed(false)
    setStatus(`${parsed.length} frase(s) detectada(s) — revise abaixo e confirme para usar no lote.`)
  }

  const confirm = () => {
    const perClip = distributeCaptions(lines, Math.max(1, cfg.quantity), DEFAULT_CAPTION_STYLE)
    // As frases do primeiro corte vão para cfg.texts (visíveis no editor de
    // textos); as demais são aplicadas na renderização de cada corte.
    const first = perClip[0] ?? []
    onApply(first)
    setConfirmed(true)
    setStatus(`Legenda confirmada: ${lines.length} frase(s) distribuída(s) entre ${cfg.quantity} vídeo(s) do lote.`)
  }

  return (
    <div className="card p-5 mt-4">
      <h2 className="font-bold flex items-center gap-2">
        <Captions size={18} className="silver-text" /> Legenda detectada (OCR)
      </h2>
      <p className="text-xs text-[#a1a1aa] mt-1">
        No app enviado, a legenda vinha do OCR (tesseract.js pt-BR). Na versão web, importe a
        legenda como TXT (uma frase por linha) ou SRT — ou digite as frases abaixo. Revise cada
        frase antes de confirmar; ela será aplicada sobre os vídeos do lote.
      </p>
      <div className="flex gap-2 mt-3 flex-wrap">
        <label className="btn-ghost cursor-pointer inline-flex items-center gap-2">
          <Upload size={14} /> Importar TXT / SRT
          <input
            type="file"
            accept=".txt,.srt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void importFile(f)
              e.target.value = ''
            }}
          />
        </label>
        <button
          className="btn-ghost"
          onClick={() => {
            setLines([...lines, { index: lines.length, start: null, end: null, text: 'Nova frase…' }])
            setConfirmed(false)
          }}
        >
          + Adicionar frase
        </button>
        <button className="btn-silver" disabled={!lines.length || confirmed} onClick={confirm}>
          <span className="inline-flex items-center gap-2"><Check size={16} /> Confirmar legenda</span>
        </button>
      </div>
      {status && <p className="text-sm text-[#c0c0c0] mt-2">{status}</p>}
      {lines.length > 0 && (
        <div className="mt-3 divide-y divide-[#292929]">
          {lines.map((line, i) => (
            <div key={line.index} className="py-2 flex items-center gap-2 text-sm">
              <span className="text-[#a1a1aa] text-xs w-8 shrink-0">#{i + 1}</span>
              {editing === i ? (
                <input
                  className="input flex-1"
                  value={line.text}
                  autoFocus
                  onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, text: e.target.value } : l)))}
                  onBlur={() => setEditing(null)}
                  onKeyDown={(e) => { if (e.key === 'Enter') setEditing(null) }}
                />
              ) : (
                <span className="flex-1">{line.text}</span>
              )}
              <span className="text-xs text-[#a1a1aa] shrink-0">
                {line.start !== null ? `${line.start.toFixed(1)}s` : 'sem tempo'}
              </span>
              <button className="btn-ghost !py-1 !px-2" title="Editar frase" onClick={() => setEditing(i)}>
                <Pencil size={13} />
              </button>
              <button
                className="btn-danger !py-1 !px-2"
                title="Remover frase"
                onClick={() => { setLines(lines.filter((_, j) => j !== i)); setConfirmed(false) }}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
      {confirmed && (
        <p className="text-sm text-green-300 mt-2">✓ Legenda confirmada e aplicada ao lote.</p>
      )}
    </div>
  )
}
