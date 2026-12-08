import { useEffect, useState } from 'react'
import { FolderOpen, Download } from 'lucide-react'
import { fmtBytes, fmtDate, fmtTime } from '../config'
import { bridge } from '../../web/bridge'

export function Historico() {
  const [rows, setRows] = useState<{ id: string; kind: string; message: string; created_at: string }[]>([])
  useEffect(() => { bridge.historyList().then((r) => setRows(r as never)) }, [])
  return (
    <div>
      <h1 className="text-2xl font-bold">Histórico</h1>
      <p className="text-sm text-[#a1a1aa] mt-1">Registro local de tudo o que o MASTER fez (importações, lotes, exportações, falhas).</p>
      <div className="card mt-5 divide-y divide-[#292929]">
        {rows.map((r) => (
          <div key={r.id} className="px-4 py-3 flex gap-3 text-sm">
            <span className="text-[#c0c0c0] font-medium shrink-0 w-28">{r.kind}</span>
            <span className="flex-1">{r.message}</span>
            <span className="text-[#a1a1aa] text-xs shrink-0">{fmtDate(r.created_at)}</span>
          </div>
        ))}
        {rows.length === 0 && <p className="p-4 text-[#a1a1aa]">Sem eventos ainda.</p>}
      </div>
    </div>
  )
}

export function Exportacoes() {
  const [rows, setRows] = useState<{ id: string; path: string; width: number | null; height: number | null; duration: number | null; size_bytes: number | null; created_at: string }[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [status, setStatus] = useState('')
  const load = () => bridge.exportsList().then((r) => setRows(r as never))
  useEffect(() => { load() }, [])
  const zip = async () => {
    setStatus('Gerando ZIP…')
    const res = await bridge.exportsZip(selected) as { ok: boolean; path?: string; error?: string }
    setStatus(res.ok ? 'ZIP baixado para a pasta Downloads.' : `Falha ao criar ZIP: ${res.error}`)
  }
  return (
    <div>
      <h1 className="text-2xl font-bold">Exportações</h1>
      <p className="text-sm text-[#a1a1aa] mt-1">Todos os vídeos gerados pelo MASTER, salvos no IndexedDB do navegador. Baixe um por um ou vários em ZIP.</p>
      <div className="flex gap-2 mt-4">
        <button className="btn-silver" disabled={selected.length === 0} onClick={zip}>
          <span className="inline-flex items-center gap-2"><Download size={16} /> Exportar selecionados em ZIP ({selected.length})</span>
        </button>
      </div>
      {status && <p className="text-sm text-[#c0c0c0] mt-2">{status}</p>}
      <div className="card mt-4 divide-y divide-[#292929]">
        {rows.map((r) => (
          <div key={r.id} className="px-4 py-3 flex items-center gap-3 text-sm">
            <input type="checkbox" checked={selected.includes(r.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, r.id] : selected.filter((x) => x !== r.id))} />
            <span className="flex-1 truncate" title={r.path}>{r.path.split(/[\\/]/).pop()}</span>
            <span className="text-[#a1a1aa] text-xs">{r.width}×{r.height} • {fmtTime(r.duration)} • {fmtBytes(r.size_bytes)}</span>
            <span className="text-[#a1a1aa] text-xs">{fmtDate(r.created_at)}</span>
            <button className="btn-ghost !py-1 !px-3 text-xs" onClick={() => bridge.exportsOpenFolder(r.path)}><span className="inline-flex items-center gap-1"><FolderOpen size={13} /> Baixar</span></button>
          </div>
        ))}
        {rows.length === 0 && <p className="p-4 text-[#a1a1aa]">Nenhuma exportação ainda.</p>}
      </div>
    </div>
  )
}
