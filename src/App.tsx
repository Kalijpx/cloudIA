import { useState } from 'react'
import {
  LayoutDashboard, FolderKanban, Library, Wand2, Clapperboard,
  ListVideo, History, Download, Settings, X, Info
} from 'lucide-react'
import Dashboard from './renderer/pages/Dashboard'
import Projetos from './renderer/pages/Projetos'
import Biblioteca from './renderer/pages/Biblioteca'
import Automacao from './renderer/pages/Automacao'
import Editor from './renderer/pages/Editor'
import Fila from './renderer/pages/Fila'
import { Historico, Exportacoes } from './renderer/pages/Misc'
import Configuracoes from './renderer/pages/Configuracoes'
import { LOGO_256_DATA_URI, LOGO_MASTER_DATA_URI } from './web/logo'

const NAV = [
  { id: 'dashboard', label: 'Visão geral', icon: LayoutDashboard },
  { id: 'projetos', label: 'Meus projetos', icon: FolderKanban },
  { id: 'biblioteca', label: 'Biblioteca de mídias', icon: Library },
  { id: 'automacao', label: 'Automação', icon: Wand2 },
  { id: 'editor', label: 'Editor de vídeos', icon: Clapperboard },
  { id: 'fila', label: 'Fila de renderização', icon: ListVideo },
  { id: 'historico', label: 'Histórico', icon: History },
  { id: 'exportacoes', label: 'Exportações', icon: Download },
  { id: 'config', label: 'Configurações', icon: Settings }
] as const

type PageId = (typeof NAV)[number]['id']

export default function App() {
  const [page, setPage] = useState<PageId>('dashboard')
  const [showAbout, setShowAbout] = useState(false)
  return (
    <div className="flex h-full bg-[#080808] text-white">
      <aside className="w-60 shrink-0 bg-[#111111] border-r border-[#292929] flex flex-col p-4 max-md:hidden">
        <div className="flex items-center gap-3 px-1 pb-4 border-b border-[#292929]">
          <img src={LOGO_256_DATA_URI} alt="MASTER" className="w-12 h-12 rounded-xl object-cover" />
          <div>
            <div className="font-black text-xl tracking-widest silver-text">MASTER</div>
            <div className="text-xs text-[#a1a1aa]">Automação de vídeos</div>
          </div>
        </div>
        <nav className="flex flex-col gap-1 mt-4 flex-1 overflow-y-auto">
          {NAV.map((item) => {
            const Icon = item.icon
            return (
              <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => setPage(item.id)}>
                <Icon size={18} /> <span className="text-sm font-medium">{item.label}</span>
              </button>
            )
          })}
        </nav>
        <button className="nav-item" onClick={() => setShowAbout(true)}>
          <Info size={18} /> <span className="text-sm">Sobre o MASTER</span>
        </button>
        <div className="text-[11px] text-[#a1a1aa] px-2 pt-3">100% no navegador • v1.0.0 • Web</div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6 max-md:p-4">
        {/* Barra superior móvel (iPhone / telas pequenas) */}
        <div className="md:hidden flex items-center gap-3 mb-4">
          <img src={LOGO_256_DATA_URI} alt="MASTER" className="w-10 h-10 rounded-lg object-cover" />
          <span className="font-black tracking-widest silver-text">MASTER</span>
          <select className="input ml-auto w-48" value={page} onChange={(e) => setPage(e.target.value as PageId)}>
            {NAV.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
          </select>
        </div>
        <div className="fade-in" key={page}>
          {page === 'dashboard' && <Dashboard go={setPage} />}
          {page === 'projetos' && <Projetos />}
          {page === 'biblioteca' && <Biblioteca />}
          {page === 'automacao' && <Automacao />}
          {page === 'editor' && <Editor />}
          {page === 'fila' && <Fila />}
          {page === 'historico' && <Historico />}
          {page === 'exportacoes' && <Exportacoes />}
          {page === 'config' && <Configuracoes />}
        </div>
      </main>

      {showAbout && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50" onClick={() => setShowAbout(false)}>
          <div className="card p-6 w-[420px] text-center max-w-[92vw]" onClick={(e) => e.stopPropagation()}>
            <img src={LOGO_MASTER_DATA_URI} alt="MASTER" className="w-28 h-28 mx-auto rounded-2xl object-cover" />
            <h2 className="text-2xl font-black tracking-widest silver-text mt-4">MASTER</h2>
            <p className="text-sm text-[#a1a1aa] mt-2">
              Automação de vídeos verticais 100% no navegador, sem instalar nada.
              Sem nuvem, sem assinatura, sem APIs pagas.
            </p>
            <p className="text-xs text-[#a1a1aa] mt-4">Versão 1.0.0 • Web (Chrome, inclusive no iPhone)</p>
            <p className="text-xs text-[#a1a1aa]">Motor: FFmpeg.wasm (single-thread) + Canvas • Dados: IndexedDB local</p>
            <button className="btn-ghost mt-5 w-full" onClick={() => setShowAbout(false)}>
              <span className="inline-flex items-center gap-2"><X size={16} /> Fechar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
