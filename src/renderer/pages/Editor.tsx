import { useEffect, useRef, useState } from 'react'
import { Play, Pause, Scissors, Clapperboard } from 'lucide-react'
import { fmtTime, defaultBatchConfig } from '../config'
import type { MediaItem } from '../../web/types'
import { bridge } from '../../web/bridge'

export default function Editor() {
  const [videos, setVideos] = useState<MediaItem[]>([])
  const [selected, setSelected] = useState<MediaItem | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [cutStart, setCutStart] = useState(0)
  const [cutEnd, setCutEnd] = useState(0)
  const [caption, setCaption] = useState('')
  const [status, setStatus] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    bridge.mediaList('', '').then((r) => setVideos((r as MediaItem[]).filter((i) => i.kind === 'video')))
  }, [])

  const src = selected ? bridge.mediaUrl(selected.id) : ''
  const duration = selected?.duration ?? 0

  const seek = (t: number) => {
    const v = videoRef.current
    if (v) { v.currentTime = t; setTime(t) }
  }

  const renderCut = async () => {
    if (!selected) return
    setStatus('Enfileirando corte…')
    const info = await bridge.info() as { outputDefault: string }
    const cfg = defaultBatchConfig(info.outputDefault)
    cfg.quantity = 1
    cfg.clipDuration = Math.max(1, (cutEnd || duration) - cutStart)
    cfg.cutMode = 'manual'
    cfg.cutStart = cutStart
    cfg.prefix = 'MASTER_corte_'
    cfg.texts = caption.trim() ? [{ text: caption.trim(), fontSize: 64, color: '#FFFFFF', outlineColor: '#000000', shadowColor: '#000000', backgroundColor: null, align: 2, verticalPos: 50, bold: true, outline: 3, shadow: 2, fadeInMs: 300, fadeOutMs: 300 }] : []
    const res = await bridge.automationEnqueue(cfg) as { ok: boolean; error?: string }
    setStatus(res.ok ? 'Corte enfileirado! Acompanhe na Fila de renderização.' : `Falha: ${res.error}`)
  }

  return (
    <div>
      <h1 className="text-2xl font-bold flex items-center gap-2"><Clapperboard className="silver-text" /> Editor de vídeos</h1>
      <p className="text-sm text-[#a1a1aa] mt-1">Player funcional, prévia vertical e timeline com início/fim do corte e legenda.</p>

      <div className="grid grid-cols-3 gap-4 mt-5">
        <div className="card p-4">
          <h2 className="font-bold text-sm">Vídeos importados</h2>
          <div className="mt-2 space-y-1 max-h-96 overflow-y-auto">
            {videos.map((v) => (
              <button key={v.id} className={`w-full text-left text-sm px-2 py-2 rounded-lg ${selected?.id === v.id ? 'bg-[#191919] text-[#c0c0c0]' : 'hover:bg-[#191919]'}`} onClick={() => { setSelected(v); setCutStart(0); setCutEnd(v.duration ?? 0); setTime(0) }}>
                {v.name} <span className="text-[#a1a1aa]">({fmtTime(v.duration)})</span>
              </button>
            ))}
            {videos.length === 0 && <p className="text-sm text-[#a1a1aa]">Nenhum vídeo importado.</p>}
          </div>
        </div>

        <div className="col-span-2 card p-4">
          {selected ? (
            <>
              <div className="flex justify-center bg-black rounded-xl overflow-hidden">
                <video
                  ref={videoRef}
                  src={src}
                  className="max-h-[380px] w-auto"
                  onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  controls={false}
                />
              </div>
              {caption && (
                <div className="text-center font-black text-lg mt-2" style={{ textShadow: '2px 2px 0 #000, -1px -1px 0 #000' }}>{caption}</div>
              )}
              <div className="flex items-center gap-3 mt-3">
                <button className="btn-silver !px-3 !py-2" onClick={() => { const v = videoRef.current; if (!v) return; if (v.paused) v.play(); else v.pause() }}>
                  {playing ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <span className="text-sm">{fmtTime(time)} / {fmtTime(duration)}</span>
                <input type="range" min={0} max={duration || 1} step={0.1} value={time} className="flex-1 accent-[#c0c0c0]" onChange={(e) => seek(Number(e.target.value))} />
              </div>
              {/* Timeline real: faixas vídeo / legenda */}
              <div className="mt-4">
                <div className="text-xs text-[#a1a1aa] mb-1">Timeline — faixa de vídeo (clique para mover o playhead)</div>
                <div className="relative h-12 bg-[#111111] border border-[#292929] rounded-lg overflow-hidden cursor-pointer" onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect()
                  seek(((e.clientX - rect.left) / rect.width) * (duration || 1))
                }}>
                  <div className="absolute inset-y-0 left-0 bg-[#c0c0c0]/25" style={{ width: `${duration ? ((cutEnd || duration) / duration) * 100 : 0}%` }} />
                  <div className="absolute inset-y-0 bg-[#c0c0c0]/40 border-x border-[#c0c0c0]" style={{ left: `${duration ? (cutStart / duration) * 100 : 0}%`, width: `${duration ? (((cutEnd || duration) - cutStart) / duration) * 100 : 0}%` }} />
                  <div className="absolute top-0 bottom-0 w-0.5 bg-red-500" style={{ left: `${duration ? (time / duration) * 100 : 0}%` }} />
                </div>
                <div className="text-xs text-[#a1a1aa] mt-1">Faixa de legenda: {caption ? `"${caption}"` : 'sem legenda'}</div>
                <div className="grid grid-cols-3 gap-2 mt-3">
                  <div><label className="text-xs text-[#a1a1aa]">Início do corte (s)</label>
                    <input type="number" min={0} step={0.1} className="input" value={cutStart} onChange={(e) => setCutStart(Math.max(0, Number(e.target.value) || 0))} /></div>
                  <div><label className="text-xs text-[#a1a1aa]">Fim do corte (s)</label>
                    <input type="number" min={0} step={0.1} className="input" value={cutEnd} onChange={(e) => setCutEnd(Number(e.target.value) || 0)} /></div>
                  <div><label className="text-xs text-[#a1a1aa]">Legenda sobre o vídeo</label>
                    <input className="input" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Texto da legenda…" /></div>
                </div>
                <button className="btn-silver mt-3" onClick={renderCut}><span className="inline-flex items-center gap-2"><Scissors size={16} /> Gerar este corte</span></button>
                {status && <p className="text-sm text-[#c0c0c0] mt-2">{status}</p>}
              </div>
            </>
          ) : (
            <p className="text-[#a1a1aa]">Selecione um vídeo à esquerda para editar.</p>
          )}
        </div>
      </div>
    </div>
  )
}
