// MASTER Web — Tipos (adaptados do Windows/Electron para o navegador).
// Na web não há caminho de arquivo no disco: `path` guarda o nome original
// do arquivo e o conteúdo (Blob) vive no IndexedDB.
export type Aspect = '9:16' | '16:9' | '1:1' | '4:5'
export type Resolution = '720p' | '1080p' | '1440p' | '4K'
export type Fps = 24 | 30 | 60
export type Container = 'mp4' | 'mov' | 'webm'
export type PerfMode = 'economico' | 'equilibrado' | 'desempenho'
export type Distribution = 'sequencial' | 'aleatoria'

export interface TextStyle {
  text: string
  fontSize: number // px (altura de referência 1080)
  color: string // #RRGGBB
  outlineColor: string
  shadowColor: string
  backgroundColor: string | null
  align: 1 | 2 | 3 // 1 esquerda, 2 centro, 3 direita (ASS)
  verticalPos: number // % da altura (0 topo, 100 base)
  bold: boolean
  outline: number
  shadow: number
  fadeInMs: number
  fadeOutMs: number
}

export interface AudioTrack {
  path: string
  name: string
  volume: number // 0..1.5
  fadeInMs: number
  fadeOutMs: number
}

export interface ClipPlan {
  index: number
  name: string
  sources: string[] // caminhos dos vídeos de origem
  start: number // s no primeiro vídeo
  duration: number // s
  texts: TextStyle[]
  music: AudioTrack | null
  removeOriginalAudio: boolean
  watermarkPath: string | null
}

export interface BatchConfig {
  projectId: string
  projectName: string
  quantity: number
  clipDuration: number // s por corte
  minDuration: number
  maxDuration: number
  aspect: Aspect
  resolution: Resolution
  fps: Fps
  container: Container
  distribution: Distribution
  seed: number
  allowRepeats: boolean
  maxRepeats: number
  cutMode: 'intervalo' | 'cena' | 'manual'
  cutStart: number
  cutEnd: number // 0 = até o fim
  zoom: number // 1.0 = sem zoom
  transition: boolean
  transitionDuration: number
  normalizeFps: boolean
  volume: number
  removeOriginalAudio: boolean
  fadeInMs: number
  fadeOutMs: number
  texts: TextStyle[]
  musicPaths: string[]
  watermarkPath: string | null
  watermarkOpacity: number
  outputDir: string
  prefix: string
  quality: number // CRF 18..28
  perfMode: PerfMode
}

export interface MediaItem {
  id: string
  path: string // na web: nome original do arquivo (sem caminho de disco)
  kind: 'video' | 'image' | 'audio' | 'text' | 'subtitle'
  name: string
  sha256: string | null
  duration: number | null
  width: number | null
  height: number | null
  format: string | null
  size_bytes: number | null
  thumb_path: string | null // na web: não usado (ver thumb_data)
  thumb_data: string | null // miniatura como data URL (JPEG)
  category: string
  created_at: string
}

export interface JobRow {
  id: string
  project_id: string | null
  name: string
  status: 'pendente' | 'renderizando' | 'concluido' | 'falha' | 'cancelado' | 'pausado'
  progress: number
  output_path: string | null
  log: string
  config_json: string
  error: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
}

export interface HardwareInfo {
  cpuModel: string
  cpuCores: number
  cpuLoad: number // % instantâneo (amostra de 200 ms)
  ramTotalGb: number
  ramFreeGb: number
  ramUsedPercent: number
  diskTotalGb: number
  diskFreeGb: number
  diskPath: string
  gpu: string | null
  encoders: { nvenc: boolean; amf: boolean; qsv: boolean; cpu: boolean }
  ffmpegPath: string | null
  ffmpegVersion: string | null
  ffprobePath: string | null
  platform: string
}

// ---- Tipos próprios da versão web ----

export interface ProjectRow {
  id: string
  name: string
  config_json: string | null
  created_at: string
  updated_at: string
}

export interface PresetRow {
  id: string
  name: string
  config_json: string
  created_at: string
}

export interface HistoryRow {
  id: string
  kind: string
  message: string
  created_at: string
}

export interface ExportRow {
  id: string
  path: string // nome do arquivo gerado
  width: number | null
  height: number | null
  duration: number | null
  size_bytes: number | null
  created_at: string
}

export interface AppInfo {
  hardware: HardwareInfo
  counts: { projetos: number; midias: number; concluidos: number; pendentes: number; falhas: number; exportacoes: number }
  version: string
  outputDefault: string
}
