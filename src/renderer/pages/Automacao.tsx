import { useEffect, useState } from 'react'
import { Wand2, Play, Save, Eye, FolderOpen, Music, Type, Image as ImageIcon } from 'lucide-react'
import { defaultBatchConfig, fmtTime } from '../config'
import type { BatchConfig, MediaItem, TextStyle } from '../../web/types'
import OcrPanel from '../components/OcrPanel'
import { bridge } from '../../web/bridge'

interface PlanRow { name: string; source: string; start: number; duration: number; music: string | null; texts: string[] }

const EMPTY_TEXT: TextStyle = {
  text: '', fontSize: 64, color: '#FFFFFF', outlineColor: '#000000', shadowColor: '#000000',
  backgroundColor: null, align: 2, verticalPos: 50, bold: true, outline: 3, shadow: 2, fadeInMs: 300, fadeOutMs: 300
}

export default function Automacao() {
  const [cfg, setCfg] = useState<BatchConfig>(() => defaultBatchConfig(''))
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([])
  const [musics, setMusics] = useState<MediaItem[]>([])
  const [images, setImages] = useState<MediaItem[]>([])
  const [plan, setPlan] = useState<PlanRow[]>([])
  const [status, setStatus] = useState('')
  const [presetName, setPresetName] = useState('')
  const [presets, setPresets] = useState<{ id: string; name: string; config_json: string }[]>([])

  useEffect(() => {
    bridge.info().then((d) => setCfg((c) => ({ ...c, outputDir: c.outputDir || (d as { outputDefault: string }).outputDefault })))
    bridge.projectList().then((r) => setProjects(r as { id: string; name: string }[]))
    bridge.mediaList('', '').then((r) => {
      const items = r as MediaItem[]
      setMusics(items.filter((i) => i.kind === 'audio'))
      setImages(items.filter((i) => i.kind === 'image'))
    })
    bridge.presetList().then((r) => setPresets(r as { id: string; name: string; config_json: string }[]))
  }, [])

  const set = <K extends keyof BatchConfig>(k: K, v: BatchConfig[K]) => setCfg((c) => ({ ...c, [k]: v }))

  const preview = async () => {
    setStatus('Calculando prévia do lote…')
    const rows = await bridge.automationPreview(cfg) as PlanRow[]
    setPlan(rows)
    setStatus(rows.length ? `${rows.length} vídeo(s) planejados — confira abaixo antes de gerar.` : 'Nenhum vídeo na biblioteca para planejar. Importe vídeos primeiro.')
  }

  const enqueue = async () => {
    setStatus('Enfileirando lote…')
    const res = await bridge.automationEnqueue(cfg) as { ok: boolean; count?: number; error?: string }
    if (!res.ok) { setStatus(`Não foi possível enfileirar: ${res.error}`); return }
    setStatus(`${res.count} vídeo(s) enfileirados! Acompanhe na Fila de renderização.`)
    if (cfg.projectId) bridge.projectSaveConfig(cfg.projectId, cfg)
  }

  const addText = () => set('texts', [...cfg.texts, { ...EMPTY_TEXT, text: `Texto ${cfg.texts.length + 1}` }])
  const updateText = (i: number, patch: Partial<TextStyle>) => {
    const texts = cfg.texts.map((t, j) => (j === i ? { ...t, ...patch } : t))
    set('texts', texts)
  }

  return (
    <div>
      <h1 className="text-2xl font-bold flex items-center gap-2"><Wand2 className="silver-text" /> Automação</h1>
      <p className="text-sm text-[#a1a1aa] mt-1">Produção em massa real com FFmpeg: combine clipes, aplique textos, músicas e exporte em lote. Sem limite artificial de quantidade.</p>

      <div className="grid grid-cols-2 gap-4 mt-5">
        <div className="card p-5 space-y-3">
          <h2 className="font-bold">Projeto e origem</h2>
          <label className="text-xs text-[#a1a1aa]">Projeto</label>
          <select className="input" value={cfg.projectId} onChange={(e) => {
            const p = projects.find((x) => x.id === e.target.value)
            set('projectId', e.target.value)
            if (p) set('projectName', p.name)
            if (e.target.value) bridge.projectGetConfig(e.target.value).then((saved) => { if (saved && Object.keys(saved as object).length) setCfg((c) => ({ ...(saved as unknown as BatchConfig), projectId: c.projectId, projectName: c.projectName })) })
          }}>
            <option value="">Sem projeto (lote avulso)</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs text-[#a1a1aa]">Quantidade de vídeos</label>
              <input type="number" min={1} max={1000} className="input" value={cfg.quantity} onChange={(e) => set('quantity', Math.max(1, Number(e.target.value) || 1))} /></div>
            <div><label className="text-xs text-[#a1a1aa]">Duração do corte (s)</label>
              <input type="number" min={1} max={300} className="input" value={cfg.clipDuration} onChange={(e) => set('clipDuration', Number(e.target.value) || 15)} /></div>
            <div><label className="text-xs text-[#a1a1aa]">Duração mínima (s)</label>
              <input type="number" min={1} className="input" value={cfg.minDuration} onChange={(e) => set('minDuration', Number(e.target.value) || 5)} /></div>
            <div><label className="text-xs text-[#a1a1aa]">Duração máxima (s)</label>
              <input type="number" min={1} className="input" value={cfg.maxDuration} onChange={(e) => set('maxDuration', Number(e.target.value) || 30)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs text-[#a1a1aa]">Distribuição</label>
              <select className="input" value={cfg.distribution} onChange={(e) => set('distribution', e.target.value as BatchConfig['distribution'])}>
                <option value="sequencial">Sequencial</option><option value="aleatoria">Aleatória</option>
              </select></div>
            <div><label className="text-xs text-[#a1a1aa]">Modo de corte</label>
              <select className="input" value={cfg.cutMode} onChange={(e) => set('cutMode', e.target.value as BatchConfig['cutMode'])}>
                <option value="intervalo">Intervalo fixo</option><option value="cena">Detecção de cena</option><option value="manual">Manual (início fixo)</option>
              </select></div>
            <div><label className="text-xs text-[#a1a1aa]">Início do corte (s)</label>
              <input type="number" min={0} className="input" value={cfg.cutStart} onChange={(e) => set('cutStart', Number(e.target.value) || 0)} /></div>
            <div><label className="text-xs text-[#a1a1aa]">Semente aleatória</label>
              <input type="number" className="input" value={cfg.seed} onChange={(e) => set('seed', Number(e.target.value) || 0)} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.allowRepeats} onChange={(e) => set('allowRepeats', e.target.checked)} /> Permitir repetições de origem</label>
          {!cfg.allowRepeats && (
            <div><label className="text-xs text-[#a1a1aa]">Máx. de repetições por vídeo</label>
              <input type="number" min={1} className="input" value={cfg.maxRepeats} onChange={(e) => set('maxRepeats', Number(e.target.value) || 1)} /></div>
          )}
          <div>
            <label className="text-xs text-[#a1a1aa]">Músicas (distribuídas entre os vídeos)</label>
            <div className="space-y-1 mt-1 max-h-28 overflow-y-auto">
              {musics.length === 0 && <p className="text-xs text-[#a1a1aa]">Nenhum áudio importado. Importe MP3/WAV na Biblioteca.</p>}
              {musics.map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={cfg.musicPaths.includes(m.path)} onChange={(e) => set('musicPaths', e.target.checked ? [...cfg.musicPaths, m.path] : cfg.musicPaths.filter((p) => p !== m.path))} />
                  <Music size={14} className="silver-text" /> {m.name}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="font-bold">Formato e exportação</h2>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs text-[#a1a1aa]">Proporção</label>
              <select className="input" value={cfg.aspect} onChange={(e) => set('aspect', e.target.value as BatchConfig['aspect'])}>
                <option value="9:16">9:16 (Reels/TikTok)</option><option value="16:9">16:9</option><option value="1:1">1:1</option><option value="4:5">4:5</option>
              </select></div>
            <div><label className="text-xs text-[#a1a1aa]">Resolução</label>
              <select className="input" value={cfg.resolution} onChange={(e) => set('resolution', e.target.value as BatchConfig['resolution'])}>
                <option value="720p">720p</option><option value="1080p">1080p</option><option value="1440p">1440p</option><option value="4K">4K</option>
              </select></div>
            <div><label className="text-xs text-[#a1a1aa]">FPS</label>
              <select className="input" value={cfg.fps} onChange={(e) => set('fps', Number(e.target.value) as BatchConfig['fps'])}>
                <option value={24}>24 fps</option><option value={30}>30 fps</option><option value={60}>60 fps</option>
              </select></div>
            <div><label className="text-xs text-[#a1a1aa]">Formato</label>
              <select className="input" value={cfg.container} onChange={(e) => set('container', e.target.value as BatchConfig['container'])}>
                <option value="mp4">MP4 (H.264 + AAC)</option><option value="mov">MOV</option><option value="webm">WebM</option>
              </select></div>
            <div><label className="text-xs text-[#a1a1aa]">Qualidade (CRF — menor = melhor)</label>
              <input type="number" min={18} max={28} className="input" value={cfg.quality} onChange={(e) => set('quality', Number(e.target.value) || 23)} /></div>
            <div><label className="text-xs text-[#a1a1aa]">Modo de desempenho</label>
              <select className="input" value={cfg.perfMode} onChange={(e) => set('perfMode', e.target.value as BatchConfig['perfMode'])}>
                <option value="economico">Econômico</option><option value="equilibrado">Equilibrado</option><option value="desempenho">Desempenho máximo</option>
              </select></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs text-[#a1a1aa]">Zoom (1.0 = sem zoom)</label>
              <input type="number" step={0.1} min={1} max={2} className="input" value={cfg.zoom} onChange={(e) => set('zoom', Number(e.target.value) || 1)} /></div>
            <div><label className="text-xs text-[#a1a1aa]">Volume da música (0–1.5)</label>
              <input type="number" step={0.1} min={0} max={1.5} className="input" value={cfg.volume} onChange={(e) => set('volume', Number(e.target.value) || 0.8)} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.transition} onChange={(e) => set('transition', e.target.checked)} /> Fade de entrada/saída (transição)</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.normalizeFps} onChange={(e) => set('normalizeFps', e.target.checked)} /> Normalizar FPS</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.removeOriginalAudio} onChange={(e) => set('removeOriginalAudio', e.target.checked)} /> Remover áudio original</label>
          <div>
            <label className="text-xs text-[#a1a1aa] flex items-center gap-1"><ImageIcon size={12} /> Marca-d'água (opcional — nunca automática)</label>
            <select className="input" value={cfg.watermarkPath ?? ''} onChange={(e) => set('watermarkPath', e.target.value || null)}>
              <option value="">Sem marca-d'água</option>
              {images.map((i) => <option key={i.id} value={i.path}>{i.name}</option>)}
            </select>
          </div>
          <div><label className="text-xs text-[#a1a1aa]">Prefixo dos arquivos</label>
            <input className="input" value={cfg.prefix} onChange={(e) => set('prefix', e.target.value)} /></div>
          <div>
            <label className="text-xs text-[#a1a1aa]">Pasta de saída</label>
            <div className="flex gap-2">
              <input className="input" value={cfg.outputDir} onChange={(e) => set('outputDir', e.target.value)} />
              <span className="text-xs text-[#a1a1aa] self-center whitespace-nowrap">Na web, os vídeos gerados vão para Downloads do navegador.</span>
            </div>
          </div>
          <div>
            <label className="text-xs text-[#a1a1aa]">Preset reutilizável</label>
            <div className="flex gap-2">
              <input className="input" placeholder="Nome do preset…" value={presetName} onChange={(e) => setPresetName(e.target.value)} />
              <button className="btn-ghost whitespace-nowrap" onClick={() => { if (presetName.trim()) bridge.presetSave(presetName.trim(), cfg).then(() => { setPresetName(''); bridge.presetList().then((r) => setPresets(r as never)) }) }}>
                <span className="inline-flex items-center gap-1"><Save size={14} /> Salvar</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {presets.map((p) => (
                <button key={p.id} className="text-xs px-2 py-1 rounded-full border border-[#292929] hover:border-[#c0c0c0]" onClick={() => setCfg((c) => ({ ...(JSON.parse(p.config_json) as BatchConfig), projectId: c.projectId, projectName: c.projectName }))}>
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card p-5 mt-4">
        <h2 className="font-bold flex items-center gap-2"><Type size={18} className="silver-text" /> Textos / legendas sobre o vídeo</h2>
        <p className="text-xs text-[#a1a1aa]">Estilo Reels/TikTok: texto centralizado com contorno e sombra, aplicado de verdade na renderização (ASS/libass).</p>
        {cfg.texts.map((t, i) => (
          <div key={i} className="grid grid-cols-6 gap-2 mt-3 items-end">
            <input className="input col-span-2" value={t.text} onChange={(e) => updateText(i, { text: e.target.value })} placeholder="Texto da legenda" />
            <div><label className="text-xs text-[#a1a1aa]">Tamanho</label><input type="number" className="input" value={t.fontSize} onChange={(e) => updateText(i, { fontSize: Number(e.target.value) || 64 })} /></div>
            <div><label className="text-xs text-[#a1a1aa]">Cor</label><input type="color" className="input !p-1 h-10" value={t.color} onChange={(e) => updateText(i, { color: e.target.value })} /></div>
            <div><label className="text-xs text-[#a1a1aa]">Posição vertical %</label><input type="number" min={0} max={100} className="input" value={t.verticalPos} onChange={(e) => updateText(i, { verticalPos: Number(e.target.value) || 50 })} /></div>
            <button className="btn-danger" onClick={() => set('texts', cfg.texts.filter((_, j) => j !== i))}>Remover</button>
          </div>
        ))}
        <button className="btn-ghost mt-3" onClick={addText}>+ Adicionar texto</button>
      </div>

      <OcrPanel cfg={cfg} onApply={(texts) => set('texts', texts)} />

      <div className="flex gap-2 mt-5">
        <button className="btn-ghost" onClick={preview}><span className="inline-flex items-center gap-2"><Eye size={16} /> Prévia do lote</span></button>
        <button className="btn-silver" onClick={enqueue}><span className="inline-flex items-center gap-2"><Play size={16} /> GERAR LOTE</span></button>
      </div>
      {status && <p className="text-sm text-[#c0c0c0] mt-3">{status}</p>}
      <div className="card p-4 mt-3">
        <h2 className="font-bold text-sm">Status do lote</h2>
        <p className="text-sm text-[#a1a1aa] mt-1">
          {plan.length ? `${plan.length} vídeo(s) planejados • ${cfg.quantity} solicitado(s) • ${cfg.aspect} • ${cfg.resolution} • ${cfg.fps} fps • ${cfg.container.toUpperCase()}` : 'Nenhuma prévia calculada ainda — clique em "Prévia do lote" para ver o planejamento antes de gerar.'}
        </p>
      </div>

      {plan.length > 0 && (
        <div className="card p-5 mt-4">
          <h2 className="font-bold">Prévia do lote ({plan.length})</h2>
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[#a1a1aa]"><th className="py-1">Arquivo</th><th>Origem</th><th>Início</th><th>Duração</th><th>Música</th><th>Textos</th></tr></thead>
              <tbody>
                {plan.slice(0, 20).map((p) => (
                  <tr key={p.name} className="border-t border-[#292929]">
                    <td className="py-1 font-medium">{p.name}</td><td>{p.source}</td><td>{fmtTime(p.start)}</td><td>{fmtTime(p.duration)}</td><td>{p.music ?? '—'}</td><td>{p.texts.join(' • ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {plan.length > 20 && <p className="text-xs text-[#a1a1aa] mt-2">Mostrando 20 de {plan.length} — o lote completo será gerado na fila.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
