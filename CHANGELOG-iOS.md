# CHANGELOG-iOS — MASTER Web

## [1.0.0] — 2026-12-08

Versão web inicial do MASTER (Chrome, inclusive no iPhone, via GitHub Pages).

### Adicionado

- Projeto Vite + React 18 + TypeScript + Tailwind, 100% estático,
  `base: './'` (GitHub Pages em subpasta).
- 9 telas reaproveitadas do MASTER Windows e adaptadas para a web:
  Dashboard, Projetos, Biblioteca, Automação, Editor, Fila, Histórico,
  Exportações, Configurações + Sobre (logo prata, v1.0.0).
- Camada web `src/web/`: `bridge.ts` (mesma assinatura do `window.master.*`),
  `db.ts` (IndexedDB), `engine.ts` (probe, miniatura, `planBatch`, render
  FFmpeg.wasm single-thread + fallback Canvas + MediaRecorder),
  `subtitles.ts` (TXT/SRT).
- Armazenamento local: IndexedDB (mídias, projetos, presets, fila,
  histórico, exportações) + localStorage (configurações).
- Fila sequencial com progresso real, cancelar, tentar de novo,
  pausar/retomar e recuperação de jobs "renderizando" após fechar a aba.
- Painel "Legenda detectada (OCR)" com importar TXT/SRT, revisar
  (editar/remover frase) e confirmar; "Status do lote" e botão GERAR LOTE.
- Exportações: baixar individual, compartilhar via Web Share API quando
  disponível, ZIP via JSZip.
- Biblioteca: importar arquivos/pastas, miniaturas reais, metadados,
  busca, categorias, duplicadas por SHA-256 (`crypto.subtle`), drag & drop.
- Dashboard com contagens reais do IndexedDB e hardware do navegador
  (núcleos, `navigator.deviceMemory`, `navigator.storage.estimate`).
- Editor com player `<video>`, prévia, timeline início/fim e legenda.
- Logos prata oficiais copiadas sem alteração (`public/brand/`).
- Fonte DejaVuSans-Bold empacotada (`public/fonts/`) para texto sobre o
  vídeo no FFmpeg.wasm.
- Workflow GitHub Actions `.github/workflows/pages.yml` (Node 20, `npm ci`,
  `npm run build`, deploy no Pages).
- Docs em pt-BR: `README.md`, `PROGRESS-iOS.md`, `TEST-RESULTS-iOS.md`,
  `CHANGELOG-iOS.md`.

### Mudado (vs. Windows)

- SQLite → IndexedDB; IPC Electron → bridge web; pasta de saída no disco →
  Downloads do navegador; FFmpeg nativo → FFmpeg.wasm single-thread
  (GitHub Pages não envia COOP/COEP) + fallback Canvas.
- Identidade: prata e branco (o Windows ainda usava dourado no CSS; a web
  já nasce prata, conforme o app enviado).
- OCR tesseract.js → legenda por TXT/SRT importado ou digitada
  (documentado no README).

### Cancelado

- App nativo SwiftUI/Xcode — arquivado em `_arquivo-ios-nativo/`, sem
  App Store.
