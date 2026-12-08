import type { BatchConfig } from '../web/types'

export function defaultBatchConfig(outputDir = ''): BatchConfig {
  return {
    projectId: '',
    projectName: 'Projeto sem nome',
    quantity: 10,
    clipDuration: 15,
    minDuration: 5,
    maxDuration: 30,
    aspect: '9:16',
    resolution: '1080p',
    fps: 30,
    container: 'mp4',
    distribution: 'sequencial',
    seed: 42,
    allowRepeats: true,
    maxRepeats: 3,
    cutMode: 'intervalo',
    cutStart: 0,
    cutEnd: 0,
    zoom: 1,
    transition: false,
    transitionDuration: 0.5,
    normalizeFps: true,
    volume: 0.8,
    removeOriginalAudio: false,
    fadeInMs: 300,
    fadeOutMs: 300,
    texts: [],
    musicPaths: [],
    watermarkPath: null,
    watermarkOpacity: 0.8,
    outputDir,
    prefix: 'MASTER_',
    quality: 23,
    perfMode: 'equilibrado'
  }
}

export function fmtTime(s: number | null | undefined): string {
  if (s === null || s === undefined || Number.isNaN(s)) return '—'
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}

export function fmtBytes(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(2)} GB`
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleString('pt-BR') } catch { return iso }
}
