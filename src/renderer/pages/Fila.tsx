import { useEffect, useState } from 'react'
import { X, RotateCcw, Pause, Play, Trash2, FolderOpen } from 'lucide-react'
import { fmtDate } from '../config'
import type { JobRow } from '../../web/types'
import { bridge } from '../../web/bridge'

const STATUS_LABEL: Record<string, string> = {
  pendente: 'Pendente', renderizando: 'Renderizando', concluido: 'Concluído',
  falha: 'Falha', cancelado: 'Cancelado', pausado: 'Pausado'
}

export default function Fila() {
  const [jobs, setJobs] = useState<JobRow[]>([])
  const [paused, setPaused] = useState(false)
  const load = () => bridge.queueList().then((r) => setJobs(r as JobRow[]))
  useEffect(() => {
    load()
    const t = setInterval(load, 1500)
    const off = bridge.onQueueProgress(() => load())
    bridge.queueIsPaused().then((p) => setPaused(p as boolean))
    return () => { clearInterval(t); off() }
  }, [])
  return (
    <div>
      <h1 className="text-2xl font-bold">Fila de renderização</h1>
      <p className="text-sm text-[#a1a1aa] mt-1">Renderizações com progresso real (FFmpeg.wasm ou Canvas). A fila sobrevive ao fechamento da aba: jobs "renderizando" voltam a "pendente".</p>
      <div className="flex gap-2 mt-4">
        <button className="btn-ghost" onClick={async () => { const p = await bridge.queuePause(!paused) as boolean; setPaused(p) }}>
          <span className="inline-flex items-center gap-2">{paused ? <Play size={16} /> : <Pause size={16} />} {paused ? 'Retomar fila' : 'Pausar fila'}</span>
        </button>
        <button className="btn-ghost" onClick={() => bridge.queueClearDone().then(load)}>
          <span className="inline-flex items-center gap-2"><Trash2 size={16} /> Limpar concluídos/cancelados</span>
        </button>
      </div>
      <div className="space-y-3 mt-4">
        {jobs.map((job) => (
          <div key={job.id} className="card p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold truncate">{job.name}</div>
                <div className="text-xs text-[#a1a1aa]">{STATUS_LABEL[job.status] ?? job.status} • criado {fmtDate(job.created_at)}
                  {job.output_path ? ` • ${job.output_path}` : ''}</div>
              </div>
              <div className="flex gap-2 shrink-0">
                {job.status === 'concluido' && job.output_path && (
                  <button className="btn-ghost !py-1 !px-3 text-sm" onClick={() => bridge.exportsOpenFolder(job.output_path!)}><span className="inline-flex items-center gap-1"><FolderOpen size={14} /> Baixar arquivo</span></button>
                )}
                {job.status === 'falha' && (
                  <button className="btn-ghost !py-1 !px-3 text-sm" onClick={() => bridge.queueRetry(job.id).then(load)}><span className="inline-flex items-center gap-1"><RotateCcw size={14} /> Tentar de novo</span></button>
                )}
                {(job.status === 'pendente' || job.status === 'renderizando' || job.status === 'pausado') && (
                  <button className="btn-danger !py-1 !px-3 text-sm" onClick={() => bridge.queueCancel(job.id).then(load)}><span className="inline-flex items-center gap-1"><X size={14} /> Cancelar</span></button>
                )}
              </div>
            </div>
            <div className="progress mt-3"><div style={{ width: `${job.progress}%` }} /></div>
            <div className="text-xs text-[#a1a1aa] mt-1">{Math.round(job.progress)}%</div>
            {job.error && <p className="text-xs text-red-300 mt-2 whitespace-pre-wrap break-words">{job.error}</p>}
          </div>
        ))}
        {jobs.length === 0 && <p className="text-[#a1a1aa]">Fila vazia. Gere um lote na Automação.</p>}
      </div>
    </div>
  )
}
