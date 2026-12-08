import { useEffect, useState } from 'react'
import { Settings as SettingsIcon, Database, FolderOpen, Cpu, AlertTriangle } from 'lucide-react'
import { bridge } from '../../web/bridge'

export default function Configuracoes() {
  const [info, setInfo] = useState<Awaited<ReturnType<typeof bridge.info>> | null>(null)
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [outputDir, setOutputDir] = useState('')
  const [maxSim, setMaxSim] = useState('1')
  const [status, setStatus] = useState('')

  useEffect(() => {
    bridge.info().then((d) => { setInfo(d); setOutputDir(d.outputDefault) })
    bridge.settingsGet().then((s) => {
      const st = s as Record<string, string>
      setSettings(st)
      if (st.output_dir) setOutputDir(st.output_dir)
      if (st.max_simultaneos) setMaxSim(st.max_simultaneos)
    })
  }, [])

  const save = async () => {
    await bridge.settingsSet('output_dir', outputDir)
    await bridge.settingsSet('max_simultaneos', maxSim)
    setStatus('Configurações salvas.')
  }

  const hw = info?.hardware
  return (
    <div>
      <h1 className="text-2xl font-bold flex items-center gap-2"><SettingsIcon className="silver-text" /> Configurações</h1>
      <p className="text-sm text-[#a1a1aa] mt-1">Tudo salvo localmente no IndexedDB do navegador. Nenhuma configuração sai do seu computador.</p>

      <div className="grid grid-cols-2 gap-4 mt-5">
        <div className="card p-5 space-y-3">
          <h2 className="font-bold">Pastas e renderização</h2>
          <div>
            <label className="text-xs text-[#a1a1aa]">Pasta de saída padrão</label>
            <div className="flex gap-2">
              <input className="input" value={outputDir} onChange={(e) => setOutputDir(e.target.value)} />
              <span className="text-xs text-[#a1a1aa] self-center">Na web, os arquivos gerados são baixados para a pasta Downloads do navegador.</span>
            </div>
          </div>
          <div>
            <label className="text-xs text-[#a1a1aa]">Renderizações simultâneas (v1: fila sequencial — 1 por vez)</label>
            <input type="number" min={1} max={4} className="input" value={maxSim} onChange={(e) => setMaxSim(e.target.value)} />
          </div>
          <button className="btn-silver" onClick={save}>Salvar configurações</button>
          {status && <p className="text-sm text-[#c0c0c0]">{status}</p>}
          <div className="text-xs text-[#a1a1aa]">Configurações atuais no banco: {Object.keys(settings).length ? Object.keys(settings).join(', ') : 'nenhuma personalizada ainda'}</div>
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="font-bold flex items-center gap-2"><Cpu size={18} className="silver-text" /> FFmpeg e hardware</h2>
          {hw ? (
            <div className="text-sm space-y-2">
              <div><span className="text-[#a1a1aa]">FFmpeg:</span> {hw.ffmpegPath ? `${hw.ffmpegVersion} (${hw.ffmpegPath})` : 'não encontrado'}</div>
              <div><span className="text-[#a1a1aa]">FFprobe:</span> {hw.ffprobePath ?? 'não encontrado'}</div>
              <div><span className="text-[#a1a1aa]">CPU:</span> {hw.cpuModel} — {hw.cpuCores} núcleos, uso atual {hw.cpuLoad}%</div>
              <div><span className="text-[#a1a1aa]">RAM:</span> {hw.ramFreeGb} GB livres de {hw.ramTotalGb} GB</div>
              <div><span className="text-[#a1a1aa]">Disco:</span> {hw.diskFreeGb} GB livres de {hw.diskTotalGb} GB ({hw.diskPath})</div>
              <div><span className="text-[#a1a1aa]">GPU:</span> {hw.gpu ?? 'não detectada'}</div>
              <div><span className="text-[#a1a1aa]">Encoders testados:</span> NVENC {hw.encoders.nvenc ? '✓' : '✗'} • AMF {hw.encoders.amf ? '✓' : '✗'} • Quick Sync {hw.encoders.qsv ? '✓' : '✗'} • CPU libx264 {hw.encoders.cpu ? '✓' : '✗'}</div>
              {!hw.ffmpegPath && (
                <div className="flex gap-2 items-start bg-[#3a0d0d] border border-[#7f1d1d] rounded-lg p-3 text-sm">
                  <AlertTriangle size={18} className="text-red-300 shrink-0 mt-0.5" />
                  <span>Na versão web o FFmpeg roda como WebAssembly (single-thread) dentro do navegador — não é preciso instalar nada, mas a renderização é mais lenta que no Windows.</span>
                </div>
              )}
            </div>
          ) : <p className="text-[#a1a1aa]">Carregando…</p>}
        </div>
      </div>

      <div className="card p-5 mt-4">
        <h2 className="font-bold flex items-center gap-2"><Database size={18} className="silver-text" /> Banco de dados local</h2>
        <p className="text-sm text-[#a1a1aa] mt-2">Projetos, mídias, presets, fila, histórico e exportações ficam no <b>IndexedDB</b> do navegador (banco <b>master-web</b>). O salvamento é automático e persiste após fechar o Chrome.</p>
        <button className="btn-ghost mt-3" onClick={() => bridge.revealDb()}>Baixar backup dos dados (JSON)</button>
        <p className="text-xs text-[#a1a1aa] mt-3">Atenção: limpar os dados do site no navegador apaga a Biblioteca e a fila. Faça backup (botão acima) antes de limpar o histórico do Chrome.</p>
      </div>
    </div>
  )
}
