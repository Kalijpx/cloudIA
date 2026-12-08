import { useEffect, useState } from 'react'
import { Video, CheckCircle2, Clock, AlertTriangle, Download, Cpu, MemoryStick, HardDrive, MonitorPlay } from 'lucide-react'
import { fmtBytes } from '../config'
import { bridge } from '../../web/bridge'

interface Info {
  hardware: {
    cpuModel: string; cpuCores: number; cpuLoad: number
    ramTotalGb: number; ramFreeGb: number; ramUsedPercent: number
    diskTotalGb: number; diskFreeGb: number; diskPath: string
    gpu: string | null
    encoders: { nvenc: boolean; amf: boolean; qsv: boolean; cpu: boolean }
    ffmpegPath: string | null; ffmpegVersion: string | null
    ffprobePath: string | null; platform: string
  }
  counts: { projetos: number; midias: number; concluidos: number; pendentes: number; falhas: number; exportacoes: number }
  version: string
  outputDefault: string
}

export default function Dashboard({ go }: { go: (p: never) => void }) {
  const [info, setInfo] = useState<Info | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    const load = () => bridge.info().then((d) => { if (alive) setInfo(d as Info) }).catch((e) => setError(String(e)))
    load()
    const t = setInterval(load, 3000)
    return () => { alive = false; clearInterval(t) }
  }, [])

  if (error) return <div className="card p-6 text-red-300">Erro ao carregar dados reais: {error}</div>
  if (!info) return <div className="text-[#a1a1aa]">Carregando dados reais do sistema…</div>

  const hw = info.hardware
  const cards = [
    { label: 'Mídias importadas', value: info.counts.midias, icon: Video },
    { label: 'Vídeos produzidos', value: info.counts.concluidos, icon: CheckCircle2 },
    { label: 'Na fila / renderizando', value: info.counts.pendentes, icon: Clock },
    { label: 'Com falha', value: info.counts.falhas, icon: AlertTriangle },
    { label: 'Exportações', value: info.counts.exportacoes, icon: Download },
    { label: 'Projetos', value: info.counts.projetos, icon: MonitorPlay }
  ]
  return (
    <div>
      <h1 className="text-2xl font-bold">Visão geral</h1>
      <p className="text-sm text-[#a1a1aa] mt-1">Dados medidos agora no seu navegador — nada aqui é fictício.</p>

      <div className="grid grid-cols-3 gap-4 mt-5">
        {cards.map((c) => {
          const Icon = c.icon
          return (
            <div key={c.label} className="card p-4">
              <div className="flex items-center gap-2 text-[#a1a1aa] text-sm"><Icon size={16} className="silver-text" />{c.label}</div>
              <div className="text-3xl font-black mt-2">{c.value}</div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-4 mt-4">
        <div className="card p-5">
          <h2 className="font-bold flex items-center gap-2"><Cpu size={18} className="silver-text" /> Hardware</h2>
          <div className="text-sm mt-3 space-y-2">
            <div><span className="text-[#a1a1aa]">CPU:</span> {hw.cpuModel} ({hw.cpuCores} núcleos)</div>
            <div><span className="text-[#a1a1aa]">GPU:</span> {hw.gpu ?? 'não detectada'}</div>
            <div><span className="text-[#a1a1aa]">Plataforma:</span> {hw.platform}</div>
            <div>
              <div className="flex justify-between text-xs text-[#a1a1aa]"><span>Uso da CPU</span><span>{hw.cpuLoad}%</span></div>
              <div className="progress mt-1"><div style={{ width: `${hw.cpuLoad}%` }} /></div>
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#a1a1aa]"><span>RAM em uso</span><span>{hw.ramUsedPercent}% • livre {hw.ramFreeGb} GB de {hw.ramTotalGb} GB</span></div>
              <div className="progress mt-1"><div style={{ width: `${hw.ramUsedPercent}%` }} /></div>
            </div>
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-bold flex items-center gap-2"><HardDrive size={18} className="silver-text" /> Disco e FFmpeg</h2>
          <div className="text-sm mt-3 space-y-2">
            <div><span className="text-[#a1a1aa]">Disco ({hw.diskPath}):</span> livre {hw.diskFreeGb} GB de {hw.diskTotalGb} GB</div>
            <div className="progress"><div style={{ width: `${hw.diskTotalGb ? Math.round(((hw.diskTotalGb - hw.diskFreeGb) / hw.diskTotalGb) * 100) : 0}%` }} /></div>
            <div><span className="text-[#a1a1aa]">FFmpeg:</span> {hw.ffmpegPath ? `${hw.ffmpegVersion ?? ''} — ${hw.ffmpegPath}` : 'NÃO ENCONTRADO — instale (ver Configurações)'}</div>
            <div><span className="text-[#a1a1aa]">FFprobe:</span> {hw.ffprobePath ?? 'não encontrado'}</div>
            <div className="flex gap-2 flex-wrap">
              <span className="text-xs px-2 py-1 rounded-full border border-[#292929]">NVENC: {hw.encoders.nvenc ? 'sim' : 'não'}</span>
              <span className="text-xs px-2 py-1 rounded-full border border-[#292929]">AMF: {hw.encoders.amf ? 'sim' : 'não'}</span>
              <span className="text-xs px-2 py-1 rounded-full border border-[#292929]">Quick Sync: {hw.encoders.qsv ? 'sim' : 'não'}</span>
              <span className="text-xs px-2 py-1 rounded-full border border-[#292929]">CPU (libx264): {hw.encoders.cpu ? 'sim' : 'não'}</span>
            </div>
            <div className="text-xs text-[#a1a1aa]">Pasta de saída padrão: {info.outputDefault}</div>
          </div>
        </div>
      </div>

      <div className="card p-5 mt-4">
        <h2 className="font-bold flex items-center gap-2"><MemoryStick size={18} className="silver-text" /> Próximo passo</h2>
        <p className="text-sm text-[#a1a1aa] mt-2">Importe vídeos na Biblioteca, configure o lote na Automação e acompanhe a renderização na Fila.</p>
        <div className="flex gap-2 mt-3">
          <button className="btn-silver" onClick={() => go('biblioteca' as never)}>Importar mídias</button>
          <button className="btn-ghost" onClick={() => go('automacao' as never)}>Ir para Automação</button>
        </div>
      </div>
      <p className="text-xs text-[#a1a1aa] mt-4">MASTER v{info.version} • Dados atualizados a cada 3 s.</p>
    </div>
  )
}
