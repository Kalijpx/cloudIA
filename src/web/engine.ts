// MASTER Web — Motor de vídeo no navegador.
// Duas rotas de renderização:
//  1. FFmpeg.wasm (preferencial): corte, escala/recorte, texto (drawtext com
//     fonte DejaVuSans-Bold.ttf empacotada em public/fonts), música com
//     volume/fade, remover áudio original, normalizar fps. O núcleo usado é o
//     single-thread (@ffmpeg/core): o GitHub Pages NÃO envia os cabeçalhos
//     COOP/COEP necessários ao SharedArrayBuffer do núcleo multithread, por
//     isso o wasm roda single-thread e é mais lento que o desktop.
//  2. Fallback Canvas + MediaRecorder: se o wasm falhar ou estiver
//     indisponível, o corte é desenhado quadro a quadro num <canvas> (com
//     texto e recorte para o aspecto) e gravado com MediaRecorder (WebM, ou
//     MP4 quando o navegador suportar). Renderização real, não simulação.
import type { Aspect, BatchConfig, ClipPlan, Resolution, TextStyle } from './types'

export interface ProbeResult {
  duration: number
  width: number
  height: number
  format: string
  fps: number
  hasAudio: boolean
  codec: string
}

export function aspectSize(aspect: Aspect, resolution: Resolution): { w: number; h: number } {
  const base: Record<Resolution, number> = { '720p': 720, '1080p': 1080, '1440p': 1440, '4K': 2160 }
  const b = base[resolution]
  switch (aspect) {
    case '9:16': return { w: b, h: Math.round((b * 16) / 9) }
    case '16:9': return { w: Math.round((b * 16) / 9), h: b }
    case '1:1': return { w: b, h: b }
    case '4:5': return { w: Math.round((b * 4) / 5), h: b }
  }
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Planejamento de lote idêntico ao do Windows (determinístico por seed). */
export function planBatch(
  cfg: BatchConfig,
  videos: { path: string; duration: number }[],
  sceneTimes: number[][] = []
): ClipPlan[] {
  const rand = seededRandom(cfg.seed)
  const plans: ClipPlan[] = []
  const usage = new Map<string, number>()
  if (!videos.length) return plans
  for (let i = 0; i < cfg.quantity; i++) {
    let video = videos[0]
    if (cfg.distribution === 'aleatoria') {
      video = videos[Math.floor(rand() * videos.length)]
    } else {
      video = videos[i % videos.length]
    }
    const used = (usage.get(video.path) ?? 0) + 1
    usage.set(video.path, used)
    if (!cfg.allowRepeats && used > cfg.maxRepeats) {
      const alt = videos.find((v) => (usage.get(v.path) ?? 0) < cfg.maxRepeats)
      if (alt) {
        video = alt
        usage.set(video.path, (usage.get(video.path) ?? 0) + 1)
      }
    }
    let start = cfg.cutStart
    const maxStart = Math.max(0, video.duration - cfg.clipDuration - 0.1)
    const scenes = sceneTimes.length ? sceneTimes[i % sceneTimes.length] : []
    if (cfg.cutMode === 'cena' && scenes && scenes.length) {
      start = scenes[Math.floor(rand() * scenes.length)] ?? start
    } else if (maxStart > 0) {
      start = cfg.cutMode === 'manual' ? Math.min(cfg.cutStart, maxStart) : rand() * maxStart
    }
    start = Math.max(0, Math.min(start, Math.max(0, video.duration - 0.1)))
    const duration = Math.min(cfg.clipDuration, Math.max(1, video.duration - start))
    const musicPath = cfg.musicPaths.length ? cfg.musicPaths[i % cfg.musicPaths.length] : null
    plans.push({
      index: i,
      name: `${cfg.prefix}${String(i + 1).padStart(3, '0')}.${cfg.container}`,
      sources: [video.path],
      start,
      duration,
      texts: cfg.texts,
      music: musicPath
        ? { path: musicPath, name: musicPath.split(/[\\/]/).pop() ?? musicPath, volume: cfg.volume, fadeInMs: cfg.fadeInMs, fadeOutMs: cfg.fadeOutMs }
        : null,
      removeOriginalAudio: cfg.removeOriginalAudio,
      watermarkPath: cfg.watermarkPath
    })
  }
  return plans
}

/** Probe real via <video> + URL.createObjectURL (duração, largura, altura). */
export function probeBlob(blob: Blob): Promise<ProbeResult> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.muted = true
    v.onloadedmetadata = () => {
      const r = {
        duration: Number.isFinite(v.duration) ? v.duration : 0,
        width: v.videoWidth,
        height: v.videoHeight,
        format: blob.type || 'desconhecido',
        fps: 30,
        hasAudio: false,
        codec: ''
      }
      URL.revokeObjectURL(url)
      resolve(r)
    }
    v.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Não foi possível ler os metadados do vídeo.'))
    }
    v.src = url
  })
}

/** Miniatura real via <canvas> (frame em `at` segundos, JPEG 320 px). */
export function makeThumbnail(blob: Blob, at = 1): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'auto'
    v.onloadedmetadata = () => {
      v.currentTime = Math.min(at, Math.max(0, (v.duration || 1) - 0.1))
    }
    v.onseeked = () => {
      try {
        const scale = 320 / (v.videoWidth || 320)
        const c = document.createElement('canvas')
        c.width = 320
        c.height = Math.max(1, Math.round((v.videoHeight || 180) * scale))
        const ctx = c.getContext('2d')!
        ctx.drawImage(v, 0, 0, c.width, c.height)
        const data = c.toDataURL('image/jpeg', 0.8)
        URL.revokeObjectURL(url)
        resolve(data)
      } catch (e) {
        URL.revokeObjectURL(url)
        reject(e as Error)
      }
    }
    v.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Não foi possível gerar a miniatura.'))
    }
    v.src = url
  })
}

export async function sha256Blob(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', buf)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// ---------- FFmpeg.wasm (single-thread) ----------

let ffmpegPromise: Promise<{ ffmpeg: import('@ffmpeg/ffmpeg').FFmpeg; loaded: boolean }> | null = null

async function loadFfmpeg(): Promise<import('@ffmpeg/ffmpeg').FFmpeg> {
  if (!ffmpegPromise) {
    ffmpegPromise = (async () => {
      const { FFmpeg } = await import('@ffmpeg/ffmpeg')
      const { fetchFile } = await import('@ffmpeg/util')
      const coreURL = (await import('@ffmpeg/core?url')).default
      const wasmURL = (await import('@ffmpeg/core/wasm?url')).default
      const ffmpeg = new FFmpeg()
      ffmpeg.on('log', () => undefined)
      await ffmpeg.load({ coreURL, wasmURL })
      // Fonte para drawtext (texto sobre o vídeo), empacotada no app.
      try {
        const font = await fetchFile('fonts/DejaVuSans-Bold.ttf')
        await ffmpeg.writeFile('DejaVuSans-Bold.ttf', font)
      } catch {
        // sem fonte: o texto cai para o fallback Canvas
      }
      return { ffmpeg, loaded: true }
    })()
  }
  return (await ffmpegPromise).ffmpeg
}

function escapeDrawtext(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'").replace(/\n/g, ' ')
}

function drawtextFilter(texts: TextStyle[], w: number, h: number): string | null {
  if (!texts.length) return null
  const parts = texts.map((t) => {
    const size = Math.max(16, Math.round(t.fontSize * (h / 1080)))
    const y = Math.round((t.verticalPos / 100) * h)
    const fade =
      t.fadeInMs > 0 || t.fadeOutMs > 0
        ? `:alpha='if(lt(t,${(t.fadeInMs / 1000).toFixed(3)}),t/${(t.fadeInMs / 1000).toFixed(3)},if(gt(t,${Math.max(0, 999)}),0,1))'`
        : ''
    return (
      `drawtext=fontfile=DejaVuSans-Bold.ttf:text='${escapeDrawtext(t.text)}'` +
      `:fontsize=${size}:fontcolor=${t.color.replace('#', '0x')}:borderw=${Math.max(1, t.outline)}` +
      `:bordercolor=${t.outlineColor.replace('#', '0x')}:shadowcolor=${t.shadowColor.replace('#', '0x')}` +
      `:shadowx=2:shadowy=2:x=(w-text_w)/2:y=${y}${fade}`
    )
  })
  return parts.join(',')
}

async function renderWithWasm(
  plan: ClipPlan,
  cfg: BatchConfig,
  source: Blob,
  music: Blob | null,
  onProgress: (p: number) => void,
  signal: { cancelled: boolean }
): Promise<Blob> {
  const ffmpeg = await loadFfmpeg()
  const { fetchFile } = await import('@ffmpeg/util')
  const { w, h } = aspectSize(cfg.aspect, cfg.resolution)
  const inputName = `in_${plan.index}.${(source.type.split('/')[1] || 'mp4').split(';')[0]}`
  const outName = plan.name
  await ffmpeg.writeFile(inputName, await fetchFile(source))
  if (music) await ffmpeg.writeFile('music', await fetchFile(music))

  // Vídeo: corte + escala/recorte para o aspecto + zoom + fps + texto.
  const vf: string[] = []
  if (cfg.zoom > 1) vf.push(`scale=iw*${cfg.zoom}:ih*${cfg.zoom}`)
  vf.push(`scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`)
  if (cfg.normalizeFps) vf.push(`fps=${cfg.fps}`)
  if (cfg.transition) vf.push(`fade=t=in:st=0:d=${(cfg.transitionDuration || 0.5).toFixed(2)},fade=t=out:st=${Math.max(0, plan.duration - (cfg.transitionDuration || 0.5)).toFixed(2)}:d=${(cfg.transitionDuration || 0.5).toFixed(2)}`)
  const dt = drawtextFilter(plan.texts, w, h)
  if (dt) vf.push(dt)

  const args: string[] = ['-y', '-ss', String(plan.start), '-i', inputName]
  if (music) args.push('-i', 'music')
  args.push('-t', String(plan.duration), '-vf', vf.join(','))

  // Áudio: música com volume/fade ou áudio original (ou nenhum).
  if (music) {
    const af: string[] = []
    if (plan.removeOriginalAudio) {
      af.push(`[1:a]volume=${cfg.volume},afade=t=in:st=0:d=${(cfg.fadeInMs / 1000).toFixed(2)},afade=t=out:st=${Math.max(0, plan.duration - cfg.fadeOutMs / 1000).toFixed(2)}:d=${(cfg.fadeOutMs / 1000).toFixed(2)}[aout]`)
      args.push('-filter_complex', af.join(';'), '-map', '0:v', '-map', '[aout]')
    } else {
      af.push(
        `[0:a]volume=1[a0];[1:a]volume=${cfg.volume},afade=t=in:st=0:d=${(cfg.fadeInMs / 1000).toFixed(2)},afade=t=out:st=${Math.max(0, plan.duration - cfg.fadeOutMs / 1000).toFixed(2)}:d=${(cfg.fadeOutMs / 1000).toFixed(2)}[a1];[a0][a1]amix=inputs=2:duration=first[aout]`
      )
      args.push('-filter_complex', af.join(';'), '-map', '0:v', '-map', '[aout]')
    }
    args.push('-c:a', 'aac', '-b:a', '128k')
  } else if (plan.removeOriginalAudio) {
    args.push('-an')
  } else {
    args.push('-c:a', 'aac', '-b:a', '128k')
  }

  if (cfg.container === 'webm') {
    args.push('-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(cfg.quality))
  } else {
    args.push('-c:v', 'libx264', '-preset', cfg.perfMode === 'economico' ? 'ultrafast' : cfg.perfMode === 'equilibrado' ? 'veryfast' : 'medium', '-crf', String(cfg.quality), '-pix_fmt', 'yuv420p')
  }
  args.push('-shortest', outName)

  ffmpeg.on('progress', ({ time }) => {
    if (signal.cancelled) return
    onProgress(Math.min(100, Math.max(0, (time / 1_000_000 / plan.duration) * 100)))
  })
  try {
    await ffmpeg.exec(args)
  } finally {
    ffmpeg.off('progress', () => undefined)
  }
  if (signal.cancelled) throw new Error('Renderização cancelada.')
  const data = await ffmpeg.readFile(outName)
  await ffmpeg.deleteFile(inputName).catch(() => undefined)
  await ffmpeg.deleteFile(outName).catch(() => undefined)
  if (music) await ffmpeg.deleteFile('music').catch(() => undefined)
  const bytes = data as Uint8Array
  const mime = cfg.container === 'webm' ? 'video/webm' : 'video/mp4'
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime })
}

// ---------- Fallback Canvas + MediaRecorder ----------

async function renderWithCanvas(
  plan: ClipPlan,
  cfg: BatchConfig,
  source: Blob,
  music: Blob | null,
  onProgress: (p: number) => void,
  signal: { cancelled: boolean }
): Promise<Blob> {
  const { w, h } = aspectSize(cfg.aspect, cfg.resolution)
  const url = URL.createObjectURL(source)
  const video = document.createElement('video')
  video.muted = !music && plan.removeOriginalAudio ? true : false
  video.preload = 'auto'
  video.src = url
  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve()
    video.onerror = () => reject(new Error('Não foi possível carregar o vídeo para o fallback Canvas.'))
  })
  video.currentTime = plan.start
  await new Promise<void>((resolve) => {
    video.onseeked = () => resolve()
  })

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Áudio: origem do vídeo e/ou música roteadas para o MediaRecorder.
  let audioCtx: AudioContext | null = null
  let dest: MediaStreamAudioDestinationNode | null = null
  try {
    audioCtx = new AudioContext()
    dest = audioCtx.createMediaStreamDestination()
    if (!plan.removeOriginalAudio) {
      const vsrc = audioCtx.createMediaElementSource(video)
      vsrc.connect(dest)
      vsrc.connect(audioCtx.destination)
    }
  } catch {
    audioCtx = null
    dest = null
  }
  let musicEl: HTMLAudioElement | null = null
  if (music && audioCtx && dest) {
    musicEl = new Audio(URL.createObjectURL(music))
    musicEl.volume = Math.min(1, cfg.volume)
    try {
      const msrc = audioCtx.createMediaElementSource(musicEl)
      msrc.connect(dest)
    } catch {
      /* música sem áudio no fallback */
    }
  }

  const drawFrame = () => {
    const vw = video.videoWidth || w
    const vh = video.videoHeight || h
    const scale = Math.max(w / vw, h / vh) * cfg.zoom
    const dw = vw * scale
    const dh = vh * scale
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh)
    for (const t of plan.texts) {
      const size = Math.max(16, Math.round(t.fontSize * (h / 1080)))
      ctx.font = `${t.bold ? 'bold ' : ''}${size}px Arial, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const x = w / 2
      const y = (t.verticalPos / 100) * h
      ctx.lineWidth = Math.max(2, t.outline * 2)
      ctx.strokeStyle = t.outlineColor
      ctx.shadowColor = t.shadowColor
      ctx.shadowBlur = 4
      ctx.shadowOffsetX = 2
      ctx.shadowOffsetY = 2
      ctx.strokeText(t.text, x, y)
      ctx.fillStyle = t.color
      ctx.fillText(t.text, x, y)
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 0
    }
  }

  const mime = MediaRecorder.isTypeSupported('video/mp4')
    ? 'video/mp4'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm'
  const stream = canvas.captureStream(cfg.fps)
  if (dest) stream.addTrack(dest.stream.getAudioTracks()[0])
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 })
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime.split(';')[0] }))
    recorder.onerror = () => reject(new Error('Falha no MediaRecorder (fallback Canvas).'))
  })

  recorder.start(250)
  await video.play().catch(() => undefined)
  await musicEl?.play().catch(() => undefined)
  const t0 = performance.now()
  await new Promise<void>((resolve) => {
    const tick = () => {
      if (signal.cancelled) {
        video.pause()
        resolve()
        return
      }
      drawFrame()
      const elapsed = (performance.now() - t0) / 1000
      onProgress(Math.min(100, (elapsed / plan.duration) * 100))
      if (elapsed >= plan.duration || video.ended || video.currentTime >= plan.start + plan.duration) {
        resolve()
      } else {
        requestAnimationFrame(tick)
      }
    }
    requestAnimationFrame(tick)
  })
  video.pause()
  musicEl?.pause()
  if (recorder.state !== 'inactive') recorder.stop()
  URL.revokeObjectURL(url)
  await audioCtx?.close().catch(() => undefined)
  if (signal.cancelled) throw new Error('Renderização cancelada.')
  return done
}

// ---------- Entrada principal ----------

export interface RenderDeps {
  source: Blob
  music: Blob | null
  watermark?: Blob | null
}

/**
 * Renderiza um corte. Tenta FFmpeg.wasm; em caso de falha, usa o fallback
 * Canvas + MediaRecorder. Devolve o Blob do vídeo gerado.
 */
export async function renderClip(
  plan: ClipPlan,
  cfg: BatchConfig,
  deps: RenderDeps,
  onProgress: (p: number) => void,
  signal: { cancelled: boolean }
): Promise<{ blob: Blob; engine: 'wasm' | 'canvas' }> {
  try {
    const blob = await renderWithWasm(plan, cfg, deps.source, deps.music, onProgress, signal)
    return { blob, engine: 'wasm' }
  } catch (e) {
    if (signal.cancelled) throw e
    console.warn('[MASTER] FFmpeg.wasm indisponível, usando fallback Canvas:', e)
    const blob = await renderWithCanvas(plan, cfg, deps.source, deps.music, onProgress, signal)
    return { blob, engine: 'canvas' }
  }
}
