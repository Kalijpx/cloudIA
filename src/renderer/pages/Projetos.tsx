import { useEffect, useState } from 'react'
import { Plus, Trash2, FolderKanban } from 'lucide-react'
import { fmtDate } from '../config'
import { bridge } from '../../web/bridge'

interface Project { id: string; name: string; created_at: string; updated_at: string }

export default function Projetos() {
  const [projects, setProjects] = useState<Project[]>([])
  const [name, setName] = useState('')
  const load = () => bridge.projectList().then((r) => setProjects(r as Project[]))
  useEffect(() => { load() }, [])
  return (
    <div>
      <h1 className="text-2xl font-bold">Meus projetos</h1>
      <p className="text-sm text-[#a1a1aa] mt-1">Projetos salvos no IndexedDB do navegador. A configuração de cada projeto é salva automaticamente.</p>
      <div className="flex gap-2 mt-5">
        <input className="input" placeholder="Nome do novo projeto…" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) bridge.projectCreate(name.trim()).then(() => { setName(''); load() }) }} />
        <button className="btn-silver whitespace-nowrap" onClick={() => { if (name.trim()) bridge.projectCreate(name.trim()).then(() => { setName(''); load() }) }}>
          <span className="inline-flex items-center gap-2"><Plus size={16} /> Criar projeto</span>
        </button>
      </div>
      <div className="grid grid-cols-3 gap-4 mt-4">
        {projects.map((p) => (
          <div key={p.id} className="card p-4">
            <div className="flex items-center gap-2"><FolderKanban size={18} className="silver-text" /><span className="font-bold truncate">{p.name}</span></div>
            <div className="text-xs text-[#a1a1aa] mt-2">Criado: {fmtDate(p.created_at)}<br />Atualizado: {fmtDate(p.updated_at)}</div>
            <button className="btn-danger mt-3 !py-1 !px-3 text-sm" onClick={() => { if (confirm(`Excluir o projeto "${p.name}"?`)) bridge.projectDelete(p.id).then(load) }}>
              <span className="inline-flex items-center gap-1"><Trash2 size={14} /> Excluir</span>
            </button>
          </div>
        ))}
      </div>
      {projects.length === 0 && <p className="text-[#a1a1aa] mt-6">Nenhum projeto ainda. Crie o primeiro acima e configure-o na Automação.</p>}
    </div>
  )
}
