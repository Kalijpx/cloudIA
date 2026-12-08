import { useEffect, useState } from 'react'
import { Upload, FolderOpen, Search, Trash2, Film, Image as ImageIcon, Music, FileText, Captions } from 'lucide-react'
import { fmtBytes, fmtTime } from '../config'
import type { MediaItem } from '../../web/types'
import { bridge } from '../../web/bridge'

const KIND_ICON = { video: Film, image: ImageIcon, audio: Music, text: FileText, subtitle: Captions } as const

export default function Biblioteca() {
  const [items, setItems] = useState<MediaItem[]>([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [dragOver, setDragOver] = useState(false)

  const load = () => bridge.mediaList(search, category).then((r) => setItems(r as MediaItem[]))
  useEffect(() => { load() }, [search, category])
  useEffect(() => {
    const off = bridge.onMediaChanged(() => load())
    return () => { off() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const importMode = async (mode: 'files' | 'folder') => {
    setStatus('Importando…')
    const res = await bridge.importDialog(mode) as { imported: number; duplicates: number; failed: { file: string; error: string }[] }
    setStatus(`${res.imported} importado(s) • ${res.duplicates} duplicado(s) ignorado(s)` + (res.failed.length ? ` • ${res.failed.length} falha(s): ${res.failed[0].error}` : ''))
    load()
  }

  const categories = Array.from(new Set(items.map((i) => i.category))).filter(Boolean)

  return (
    <div>
      <h1 className="text-2xl font-bold">Biblioteca de mídias</h1>
      <p className="text-sm text-[#a1a1aa] mt-1">Vídeos, imagens, áudios, textos e legendas — importados do seu computador. Os arquivos ficam salvos no IndexedDB do navegador e persistem após fechar o Chrome. Os arquivos originais nunca são movidos nem apagados.</p>

      <div
        className={`card p-5 mt-5 text-center transition ${dragOver ? 'border-[#c0c0c0]' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={async (e) => { e.preventDefault(); setDragOver(false); setStatus('Importando…'); const res = await bridge.importFiles(Array.from(e.dataTransfer.files)); setStatus(`${res.imported} importado(s) • ${res.duplicates} duplicado(s) ignorado(s)` + (res.failed.length ? ` • ${res.failed.length} falha(s): ${res.failed[0].error}` : '')); load() }}
      >
        <p className="font-medium">Arraste arquivos aqui ou use os botões</p>
        <p className="text-xs text-[#a1a1aa] mt-1">MP4, MOV, MKV, WebM, AVI • PNG, JPG, WebP • MP3, WAV, AAC • TXT, SRT, ASS, VTT</p>
        <div className="flex gap-2 justify-center mt-3">
          <button className="btn-silver" onClick={() => importMode('files')}><span className="inline-flex items-center gap-2"><Upload size={16} /> Importar arquivos</span></button>
          <button className="btn-ghost" onClick={() => importMode('folder')}><span className="inline-flex items-center gap-2"><FolderOpen size={16} /> Importar pasta</span></button>
        </div>
        {status && <p className="text-sm text-[#c0c0c0] mt-3">{status}</p>}
      </div>

      <div className="flex gap-2 mt-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-3 text-[#a1a1aa]" />
          <input className="input pl-9" placeholder="Pesquisar por nome…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input w-48" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-4 gap-4 mt-4">
        {items.map((item) => {
          const Icon = KIND_ICON[item.kind] ?? FileText
          const thumb = item.thumb_data ?? null
          return (
            <div key={item.id} className="card overflow-hidden">
              {thumb && item.kind !== 'image' ? (
                <img src={thumb} alt={item.name} className="w-full h-28 object-cover" />
              ) : thumb && item.kind === 'image' ? (
                <img src={bridge.mediaUrl(item.id)} alt={item.name} className="w-full h-28 object-cover" />
              ) : (
                <div className="w-full h-28 flex items-center justify-center bg-[#111111]"><Icon size={32} className="silver-text" /></div>
              )}
              <div className="p-3">
                <div className="text-sm font-medium truncate" title={item.name}>{item.name}</div>
                <div className="text-xs text-[#a1a1aa] mt-1">
                  {item.kind} • {item.format ?? '—'}
                  {item.duration ? ` • ${fmtTime(item.duration)}` : ''}
                  {item.width ? ` • ${item.width}×${item.height}` : ''}
                  <br />{fmtBytes(item.size_bytes)}
                </div>
                <div className="flex gap-2 mt-2">
                  <input className="input !py-1 !px-2 text-xs" value={item.category} onChange={(e) => bridge.mediaSetCategory(item.id, e.target.value).then(load)} placeholder="categoria" />
                  <button className="btn-danger !py-1 !px-2" title="Excluir da biblioteca (o arquivo original é preservado)" onClick={() => { if (confirm(`Remover "${item.name}" da biblioteca? O arquivo original não será apagado.`)) bridge.mediaDelete(item.id).then(load) }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      {items.length === 0 && <p className="text-[#a1a1aa] mt-6">Nenhuma mídia ainda. Importe arquivos para começar.</p>}
    </div>
  )
}
