// MASTER Web — IndexedDB (substitui o SQLite do Windows).
// Lojas: media (metadados), blobs (conteúdo dos arquivos), projects,
// presets, jobs (fila), history, exports (metadados) e exportBlobs.
import { openDB, type IDBPDatabase } from 'idb'

export const DB_NAME = 'master-web'
export const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase> | null = null

export function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore('media', { keyPath: 'id' })
        db.createObjectStore('blobs', { keyPath: 'id' })
        db.createObjectStore('projects', { keyPath: 'id' })
        db.createObjectStore('presets', { keyPath: 'id' })
        db.createObjectStore('jobs', { keyPath: 'id' })
        db.createObjectStore('history', { keyPath: 'id' })
        db.createObjectStore('exports', { keyPath: 'id' })
        db.createObjectStore('exportBlobs', { keyPath: 'id' })
      }
    })
  }
  return dbPromise
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

export async function put(store: string, value: unknown): Promise<void> {
  const db = await getDb()
  await db.put(store as never, value as never)
}

export async function get<T>(store: string, key: string): Promise<T | undefined> {
  const db = await getDb()
  return db.get(store as never, key) as Promise<T | undefined>
}

export async function del(store: string, key: string): Promise<void> {
  const db = await getDb()
  await db.delete(store as never, key)
}

export async function all<T>(store: string): Promise<T[]> {
  const db = await getDb()
  return db.getAll(store as never) as Promise<T[]>
}

export async function clear(store: string): Promise<void> {
  const db = await getDb()
  await db.clear(store as never)
}
