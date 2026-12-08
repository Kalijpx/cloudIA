// MASTER Web — Bridge: mesma assinatura de métodos usada pelas páginas
// (antes `window.master.*` no Electron), implementada sobre IndexedDB +
// localStorage + o motor de vídeo do navegador (src/web/engine.ts).
//
// Armazenamento:
//  - IndexedDB (banco "master-web"): mídias (blobs), projetos, presets,
//    fila, histórico e exportações — persiste após fechar o navegador.
//  - localStorage ("master-web:settings"): configurações.
// Fila: sequencial (1 por vez), com progresso real, cancelar, tentar de
// novo, pausar/retomar. Jobs "renderizando" quando a aba fecha voltam a
// "pendente" na próxima abertura (recuperação).
import JSZip from 'jszip'
import { all, clear, del, get, nowIso, put, uid } from './db'
import { planBatch, probeBlob, makeThumbnail, renderClip, sha256Blob } from './engine'
import type {
  AppInfo, BatchConfig, ExportRow, HistoryRow, JobRow, MediaItem, PresetRow, ProjectRow
} from './types'

export interface PlanRow {
  name: string
  source: string
  start: number
  duration: number
  music: string | null
  texts: string[]
}

const SETTINGS_KEY = 'master-web:settings'
const PAUSED_KEY = 'master-web:queue-paused'
const VERSION = '1.0.0'

// ---------- utilidades ----------

function getSettings(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

const objectUrls = new Map<string, string>()
export function mediaUrl(id: string): string {
  const cached = objectUrls.get(id)
  if (cached) return cached
  // URL provisória substituída assim que o blob carregar (o <video>/<img>
  // aceita a troca via re-render; o carregamento é assíncrono).
  void get<{ id: string; blob: Blob }>('blobs', id).then((rec) => {
    if (!rec) return
    const url = URL.createObjectURL(rec.blob)
    objectUrls.set(id, url)
    notifyMedia()
  })
  return ''
}

async function getBlob(id: string): Promise<Blob | null> {
  const rec = await get<{ id: string; blob: Blob }>('blobs', id)
  return rec?.blob ?? null
}

async function logHistory(kind: string, message: string) {
  await put('history', { id: uid(), kind, message, created_at: nowIso() } satisfies HistoryRow)
}

// ---------- eventos (substituem os canais IPC onQueueProgress/onMediaChanged) ----------

type Listener = () => void
const queueListeners = new Set<Listener>()
const mediaListeners = new Set<Listener>()
function notifyQueue() {
  queueListeners.forEach((cb) => cb())
}
function notifyMedia() {
  mediaListeners.forEach((cb) => cb())
}

// ---------- importação de mídias ----------

const VIDEO_EXT = /\.(mp4|mov|mkv|webm|avi|m4v)$/i
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp)$/i
const AUDIO_EXT = /\.(mp3|wav|aac|ogg|m4a|flac)$/i
const SUB_EXT = /\.(srt|ass|vtt)$/i
const TEXT_EXT = /\.(txt|md)$/i

function kindOf(name: string): MediaItem['kind'] | null {
  if (VIDEO_EXT.test(name)) return 'video'
  if (IMAGE_EXT.test(name)) return 'image'
  if (AUDIO_EXT.test(name)) return 'audio'
  if (SUB_EXT.test(name)) return 'subtitle'
  if (TEXT_EXT.test(name)) return 'text'
  return null
}

async function importOne(file: File): Promise<{ status: 'ok' | 'dup' | 'fail'; error?: string }> {
  const kind = kindOf(file.name)
  if (!kind) return { status: 'fail', error: `Formato não suportado: ${file.name}` }
  try {
    const sha = await sha256Blob(file)
    const existing = (await all<MediaItem>('media')).find((m) => m.sha256 === sha)
    if (existing) return { status: 'dup' }
    const id = uid()
    let duration: number | null = null
    let width: number | null = null
    let height: number | null = null
    let thumb: string | null = null
    if (kind === 'video') {
      try {
        const probe = await probeBlob(file)
        duration = probe.duration || null
        width = probe.width || null
        height = probe.height || null
        thumb = await makeThumbnail(file, 1)
      } catch {
        /* metadados opcionais */
      }
    } else if (kind === 'image') {
      thumb = await new Promise<string | null>((resolve) => {
        const url = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => {
          width = img.naturalWidth
          height = img.naturalHeight
          URL.revokeObjectURL(url)
          resolve(null) // a imagem em si serve de miniatura
        }
        img.onerror = () => {
          URL.revokeObjectURL(url)
          resolve(null)
        }
        img.src = url
      })
    }
    const item: MediaItem = {
      id,
      path: file.name,
      kind,
      name: file.name,
      sha256: sha,
      duration,
      width,
      height,
      format: file.type || file.name.split('.').pop() || null,
      size_bytes: file.size,
      thumb_path: null,
      thumb_data: thumb,
      category: '',
      created_at: nowIso()
    }
    await put('blobs', { id, blob: file })
    await put('media', item)
    return { status: 'ok' }
  } catch (e) {
    return { status: 'fail', error: String(e) }
  }
}

function pickFiles(mode: 'files' | 'folder'): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    if (mode === 'folder') {
      input.setAttribute('webkitdirectory', '')
      // File System Access API (Chrome) também aceita pastas; o input com
      // webkitdirectory é o caminho compatível com Chrome no iPhone/desktop.
    }
    input.accept = 'video/*,image/*,audio/*,.txt,.srt,.ass,.vtt'
    input.onchange = () => resolve(Array.from(input.files ?? []))
    input.oncancel = () => resolve([])
    input.click()
  })
}

// ---------- fila de renderização ----------

let queueRunning = false
const cancelSignals = new Map<string, { cancelled: boolean }>()

async function recoverStuckJobs() {
  const jobs = await all<JobRow>('jobs')
  for (const j of jobs) {
    if (j.status === 'renderizando') {
      await put('jobs', { ...j, status: 'pendente', progress: 0, log: `${j.log}\nRecuperado após fechar a aba — voltou para pendente.` })
    }
  }
}

function isPaused(): boolean {
  return localStorage.getItem(PAUSED_KEY) === '1'
}

async function runQueue() {
  if (queueRunning) return
  queueRunning = true
  try {
    for (;;) {
      if (isPaused()) return
      const jobs = (await all<JobRow>('jobs'))
        .filter((j) => j.status === 'pendente')
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
      const job = jobs[0]
      if (!job) return
      const signal = { cancelled: false }
      cancelSignals.set(job.id, signal)
      await put('jobs', { ...job, status: 'renderizando', progress: 0, started_at: nowIso(), error: null })
      notifyQueue()
      try {
        const cfg = JSON.parse(job.config_json) as BatchConfig
        const plans = planBatch(cfg, await videoSourcesForPlan(cfg))
        const plan = plans[jobPlanIndex(job)] ?? plans[0]
        if (!plan) throw new Error('Nenhum vídeo de origem na biblioteca para este corte.')
        const sourceId = plan.sources[0]
        const sourceBlob = await getBlob(sourceId)
        if (!sourceBlob) throw new Error('Arquivo de origem não encontrado no IndexedDB (pode ter sido excluído da Biblioteca).')
        // Na web, musicPaths guarda o nome do arquivo; resolve para o id da mídia.
        const musicItem = plan.music
          ? (await all<MediaItem>('media')).find((m) => m.name === plan.music!.path || m.id === plan.music!.path)
          : undefined
        const musicBlob = musicItem ? await getBlob(musicItem.id) : null
        const { blob, engine } = await renderClip(
          plan,
          cfg,
          { source: sourceBlob, music: musicBlob },
          (p) => {
            void get<JobRow>('jobs', job.id).then((cur) => {
              if (cur && cur.status === 'renderizando') put('jobs', { ...cur, progress: Math.round(p) }).then(notifyQueue)
            })
          },
          signal
        )
        const exportId = uid()
        const exp: ExportRow = {
          id: exportId,
          path: plan.name,
          width: null,
          height: null,
          duration: plan.duration,
          size_bytes: blob.size,
          created_at: nowIso()
        }
        await put('exportBlobs', { id: exportId, blob })
        await put('exports', exp)
        await put('jobs', {
          ...job,
          status: 'concluido',
          progress: 100,
          output_path: exportId,
          finished_at: nowIso(),
          log: `${job.log}\nRenderizado com ${engine === 'wasm' ? 'FFmpeg.wasm (single-thread)' : 'Canvas + MediaRecorder (fallback)'}.`
        })
        await logHistory('render', `Vídeo gerado: ${plan.name}`)
      } catch (e) {
        const cur = (await get<JobRow>('jobs', job.id)) ?? job
        if (signal.cancelled || cur.status === 'cancelado') {
          await put('jobs', { ...cur, status: 'cancelado', finished_at: nowIso(), error: 'Cancelado pelo usuário.' })
        } else {
          await put('jobs', { ...cur, status: 'falha', finished_at: nowIso(), error: String(e) })
          await logHistory('falha', `Falha em ${job.name}: ${String(e)}`)
        }
      } finally {
        cancelSignals.delete(job.id)
        notifyQueue()
      }
    }
  } finally {
    queueRunning = false
  }
}

function jobPlanIndex(job: JobRow): number {
  try {
    const cfg = JSON.parse(job.config_json) as BatchConfig & { __planIndex?: number }
    return cfg.__planIndex ?? 0
  } catch {
    return 0
  }
}

async function videoSourcesForPlan(_cfg: BatchConfig): Promise<{ path: string; duration: number; name: string }[]> {
  const items = (await all<MediaItem>('media')).filter((m) => m.kind === 'video' && m.duration)
  return items.map((m) => ({ path: m.id, duration: m.duration ?? 0, name: m.name }))
}

// Recuperação ao carregar o módulo (aba reaberta).
void recoverStuckJobs().then(() => runQueue())

// ---------- API pública (mesma assinatura do preload Electron) ----------

export const bridge = {
  async info(): Promise<AppInfo> {
    const [projects, media, jobs, exps] = await Promise.all([
      all<ProjectRow>('projects'),
      all<MediaItem>('media'),
      all<JobRow>('jobs'),
      all<ExportRow>('exports')
    ])
    let storage: { quota?: number; usage?: number } = {}
    try {
      storage = (await navigator.storage?.estimate()) ?? {}
    } catch {
      /* sem Storage API */
    }
    const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    const totalGb = storage.quota ? storage.quota / 1024 ** 3 : deviceMemory ?? 0
    const freeGb = storage.quota && storage.usage ? (storage.quota - storage.usage) / 1024 ** 3 : 0
    return {
      version: VERSION,
      outputDefault: 'Downloads do navegador',
      counts: {
        projetos: projects.length,
        midias: media.length,
        concluidos: jobs.filter((j) => j.status === 'concluido').length,
        pendentes: jobs.filter((j) => j.status === 'pendente' || j.status === 'renderizando').length,
        falhas: jobs.filter((j) => j.status === 'falha').length,
        exportacoes: exps.length
      },
      hardware: {
        cpuModel: 'Navegador (Web)',
        cpuCores: navigator.hardwareConcurrency ?? 0,
        cpuLoad: 0,
        ramTotalGb: deviceMemory ?? 0,
        ramFreeGb: 0,
        ramUsedPercent: 0,
        diskTotalGb: Number(totalGb.toFixed(2)),
        diskFreeGb: Number(freeGb.toFixed(2)),
        diskPath: 'IndexedDB / armazenamento do navegador',
        gpu: null,
        encoders: { nvenc: false, amf: false, qsv: false, cpu: true },
        ffmpegPath: 'FFmpeg.wasm (single-thread, embutido)',
        ffmpegVersion: 'FFmpeg.wasm 0.12 (núcleo single-thread)',
        ffprobePath: 'probe via <video> (navegador)',
        platform: `${navigator.platform} — ${navigator.userAgent.includes('iPhone') ? 'iPhone (Chrome/Safari)' : 'navegador'}`
      }
    }
  },

  openPath(_p: string): Promise<void> {
    return Promise.resolve()
  },

  async revealDb(): Promise<void> {
    // Backup JSON de todo o banco local (o equivalente web de "mostrar master.db").
    const dump = {
      media: await all('media'),
      projects: await all('projects'),
      presets: await all('presets'),
      jobs: await all('jobs'),
      history: await all('history'),
      exports: await all('exports')
    }
    downloadBlob(new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' }), 'master-web-backup.json')
  },

  async importDialog(mode: 'files' | 'folder') {
    const files = await pickFiles(mode)
    return this.importFiles(files)
  },

  async importFiles(files: File[]) {
    let imported = 0
    let duplicates = 0
    const failed: { file: string; error: string }[] = []
    for (const f of files) {
      const r = await importOne(f)
      if (r.status === 'ok') imported++
      else if (r.status === 'dup') duplicates++
      else failed.push({ file: f.name, error: r.error ?? 'falha desconhecida' })
    }
    if (imported) {
      await logHistory('import', `${imported} arquivo(s) importado(s) para a Biblioteca.`)
      notifyMedia()
    }
    return { imported, duplicates, failed }
  },

  async mediaList(search = '', category = ''): Promise<MediaItem[]> {
    let items = await all<MediaItem>('media')
    if (search) {
      const q = search.toLowerCase()
      items = items.filter((m) => m.name.toLowerCase().includes(q))
    }
    if (category) items = items.filter((m) => m.category === category)
    return items.sort((a, b) => b.created_at.localeCompare(a.created_at))
  },

  async mediaDelete(id: string): Promise<void> {
    await del('media', id)
    await del('blobs', id)
    objectUrls.delete(id)
    notifyMedia()
  },

  async mediaSetCategory(id: string, category: string): Promise<void> {
    const item = await get<MediaItem>('media', id)
    if (item) await put('media', { ...item, category })
    notifyMedia()
  },

  async mediaReadText(id: string): Promise<string> {
    const blob = await getBlob(id)
    if (!blob) return ''
    return blob.text()
  },

  mediaUrl,

  async projectList(): Promise<ProjectRow[]> {
    return (await all<ProjectRow>('projects')).sort((a, b) => b.created_at.localeCompare(a.created_at))
  },

  async projectCreate(name: string): Promise<ProjectRow> {
    const p: ProjectRow = { id: uid(), name, config_json: null, created_at: nowIso(), updated_at: nowIso() }
    await put('projects', p)
    return p
  },

  async projectSaveConfig(id: string, config: unknown): Promise<void> {
    const p = await get<ProjectRow>('projects', id)
    if (p) await put('projects', { ...p, config_json: JSON.stringify(config), updated_at: nowIso() })
  },

  async projectGetConfig(id: string): Promise<Record<string, unknown>> {
    const p = await get<ProjectRow>('projects', id)
    if (!p?.config_json) return {}
    try {
      return JSON.parse(p.config_json) as Record<string, unknown>
    } catch {
      return {}
    }
  },

  async projectDelete(id: string): Promise<void> {
    await del('projects', id)
  },

  async presetList(): Promise<PresetRow[]> {
    return all<PresetRow>('presets')
  },

  async presetSave(name: string, config: unknown): Promise<void> {
    await put('presets', { id: uid(), name, config_json: JSON.stringify(config), created_at: nowIso() } satisfies PresetRow)
  },

  async presetDelete(id: string): Promise<void> {
    await del('presets', id)
  },

  async automationPreview(cfg: BatchConfig): Promise<PlanRow[]> {
    const videos = await videoSourcesForPlan(cfg)
    const plans = planBatch(cfg, videos)
    return plans.map((p) => ({
      name: p.name,
      source: p.sources.map((s) => videos.find((v) => v.path === s)?.name ?? s).join(', '),
      start: p.start,
      duration: p.duration,
      music: p.music?.name ?? null,
      texts: p.texts.map((t) => t.text)
    }))
  },

  async automationEnqueue(cfg: BatchConfig): Promise<{ ok: boolean; count?: number; error?: string }> {
    const videos = await videoSourcesForPlan(cfg)
    if (!videos.length) return { ok: false, error: 'Nenhum vídeo na Biblioteca. Importe vídeos primeiro.' }
    const plans = planBatch(cfg, videos)
    if (!plans.length) return { ok: false, error: 'Não foi possível planejar o lote com esta configuração.' }
    const now = nowIso()
    for (const plan of plans) {
      const jobCfg = { ...cfg, __planIndex: plan.index }
      const job: JobRow = {
        id: uid(),
        project_id: cfg.projectId || null,
        name: plan.name,
        status: 'pendente',
        progress: 0,
        output_path: null,
        log: `Planejado a partir de ${plan.sources.join(', ')} (início ${plan.start.toFixed(1)}s, ${plan.duration.toFixed(1)}s).`,
        config_json: JSON.stringify(jobCfg),
        error: null,
        created_at: now,
        started_at: null,
        finished_at: null
      }
      await put('jobs', job)
    }
    await logHistory('lote', `Lote enfileirado: ${plans.length} vídeo(s) (${cfg.projectName || 'lote avulso'}).`)
    notifyQueue()
    void runQueue()
    return { ok: true, count: plans.length }
  },

  async queueList(): Promise<JobRow[]> {
    return (await all<JobRow>('jobs')).sort((a, b) => b.created_at.localeCompare(a.created_at))
  },

  async queueCancel(id: string): Promise<void> {
    const signal = cancelSignals.get(id)
    if (signal) signal.cancelled = true
    const job = await get<JobRow>('jobs', id)
    if (job && job.status === 'pendente') {
      await put('jobs', { ...job, status: 'cancelado', finished_at: nowIso() })
    }
    notifyQueue()
  },

  async queueRetry(id: string): Promise<void> {
    const job = await get<JobRow>('jobs', id)
    if (!job) return
    await put('jobs', { ...job, status: 'pendente', progress: 0, error: null, started_at: null, finished_at: null })
    notifyQueue()
    void runQueue()
  },

  async queuePause(paused: boolean): Promise<boolean> {
    localStorage.setItem(PAUSED_KEY, paused ? '1' : '0')
    if (!paused) void runQueue()
    return paused
  },

  async queueIsPaused(): Promise<boolean> {
    return isPaused()
  },

  async queueClearDone(): Promise<void> {
    const jobs = await all<JobRow>('jobs')
    for (const j of jobs) {
      if (j.status === 'concluido' || j.status === 'cancelado' || j.status === 'falha') await del('jobs', j.id)
    }
    notifyQueue()
  },

  async historyList(): Promise<HistoryRow[]> {
    return (await all<HistoryRow>('history')).sort((a, b) => b.created_at.localeCompare(a.created_at))
  },

  async exportsList(): Promise<ExportRow[]> {
    return (await all<ExportRow>('exports')).sort((a, b) => b.created_at.localeCompare(a.created_at))
  },

  /** Na web não há pasta: baixa o arquivo exportado (ou abre o seletor de compartilhar). */
  async exportsOpenFolder(exportId: string): Promise<void> {
    await this.downloadExport(exportId)
  },

  async downloadExport(exportId: string): Promise<void> {
    const rec = await get<{ id: string; blob: Blob }>('exportBlobs', exportId)
    const meta = await get<ExportRow>('exports', exportId)
    if (!rec || !meta) return
    if (navigator.share && navigator.canShare?.({ files: [new File([rec.blob], meta.path, { type: rec.blob.type })] })) {
      try {
        await navigator.share({ files: [new File([rec.blob], meta.path, { type: rec.blob.type })], title: 'MASTER — ' + meta.path })
        return
      } catch {
        /* usuário cancelou o compartilhamento: cai para o download */
      }
    }
    downloadBlob(rec.blob, meta.path)
  },

  async exportsZip(ids: string[]): Promise<{ ok: boolean; error?: string }> {
    try {
      const zip = new JSZip()
      for (const id of ids) {
        const rec = await get<{ id: string; blob: Blob }>('exportBlobs', id)
        const meta = await get<ExportRow>('exports', id)
        if (rec && meta) zip.file(meta.path, rec.blob)
      }
      const blob = await zip.generateAsync({ type: 'blob' })
      downloadBlob(blob, `MASTER-exportacoes-${new Date().toISOString().slice(0, 10)}.zip`)
      await logHistory('export', `ZIP gerado com ${ids.length} exportação(ões).`)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: String(e) }
    }
  },

  async settingsGet(): Promise<Record<string, string>> {
    return getSettings()
  },

  async settingsSet(key: string, value: string): Promise<void> {
    const s = getSettings()
    s[key] = value
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
  },

  /** Na web não há seletor de pasta de saída: os arquivos vão para Downloads. */
  async settingsChooseOutput(): Promise<string | null> {
    return null
  },

  async exportDatabase(): Promise<void> {
    return this.revealDb()
  },

  onQueueProgress(cb: () => void): () => void {
    queueListeners.add(cb)
    return () => {
      queueListeners.delete(cb)
    }
  },

  onMediaChanged(cb: () => void): () => void {
    mediaListeners.add(cb)
    return () => {
      mediaListeners.delete(cb)
    }
  }
}

export default bridge
