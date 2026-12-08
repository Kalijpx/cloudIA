# MASTER — Versão Web (Chrome, inclusive no iPhone)

Automação de vídeos verticais 100% no navegador. Sem instalar nada, sem
servidor, sem nuvem, sem APIs pagas, sem assinatura.

**Link público (após publicar): https://kalijpx.github.io/cloudIA/**

> Repositório alvo: **Kalijpx/cloudIA** (GitHub). O conteúdo atual desse
> repositório deve ser substituído pelo MASTER Web (snapshot), preservando
> `.github/workflows/pages.yml`, que publica no GitHub Pages.

## Como abrir no Chrome

1. Abra https://kalijpx.github.io/cloudIA/ no Chrome (computador ou iPhone).
2. Importe vídeos na **Biblioteca** (botão "Importar arquivos" ou arraste
   arquivos para a área de importação).
3. Configure o lote na **Automação**, veja a **Prévia do lote** e clique em
   **GERAR LOTE**.
4. Acompanhe na **Fila** e baixe os vídeos prontos em **Exportações**.

Também funciona localmente: `npm install && npm run build` e sirva a pasta
`dist/` com qualquer servidor estático (ex.: `python3 -m http.server` dentro
de `dist/`). Todos os caminhos são relativos (`base: './'`), então funciona
em subpasta.

## O que é o MASTER Web

Port da versão Windows (Electron + React + TypeScript) para web estática,
baseada no app real enviado pelo João (MASTER v1.0.0) e no código Windows em
`~/workspace/master/`. As 9 telas foram reaproveitadas: Dashboard, Projetos,
Biblioteca, Automação, Editor, Fila, Histórico, Exportações e
Configurações — mais a tela Sobre (logo prata, v1.0.0).

Fluxo igual ao do app enviado: importar → ganchos/minerados → **"Legenda
detectada (OCR)"** (revisar/confirmar) → combinar → **"Status do lote"** →
**"GERAR LOTE"** → revisar vídeos gerados → baixar.

## Como publicar (GitHub Pages)

Pré-requisito: conta GitHub **Kalijpx** conectada e acesso ao repositório
**cloudIA** (já verificado em 2026-12-08).

1. Crie/selecione o repositório **Kalijpx/cloudIA** no GitHub.
2. Suba o conteúdo deste projeto para a branch `main`, **substituindo o
   conteúdo atual do repositório** (o João pediu: "apaga esse e coloca aí").
   Preservar `.github/workflows/pages.yml`.
3. No GitHub, vá em **Settings → Pages → Build and deployment → Source:
   GitHub Actions**.
4. Cada push em `main` dispara o workflow (`.github/workflows/pages.yml`):
   Node 20 → `npm ci` → `npm run build` → publica `dist/` no Pages.
5. Abra https://kalijpx.github.io/cloudIA/ (pode levar alguns minutos na
   primeira publicação).

Nenhum secret é necessário: o workflow usa apenas as permissões padrão do
GitHub Pages (`pages: write`, `id-token: write`).

## Requisitos

- Chrome (recomendado) ou outro navegador moderno, no computador ou no
  iPhone. No iPhone, use o Chrome.
- Espaço livre no navegador: os vídeos importados ficam no IndexedDB.
- Para renderizar: o navegador precisa suportar WebAssembly (FFmpeg.wasm)
  ou, no mínimo, Canvas + MediaRecorder (fallback).

## Armazenamento local

- **IndexedDB** (banco `master-web`): mídias (arquivos), projetos, presets,
  fila, histórico e exportações. Persiste após fechar o navegador.
- **localStorage**: configurações.
- Limpar os dados do site apaga tudo — faça backup em
  **Configurações → "Baixar backup dos dados (JSON)"**.

## Motor de vídeo

- **FFmpeg.wasm** (preferencial, carregamento lazy): corte, escala/recorte
  para 9:16/16:9/1:1/4:5, texto sobre o vídeo (drawtext com fonte
  DejaVuSans-Bold empacotada em `public/fonts`), música com volume/fade,
  remover áudio original, normalizar fps, marca-d'água **opcional — nunca
  automática**.
- **Fallback Canvas + MediaRecorder**: se o wasm falhar, o corte é desenhado
  quadro a quadro num `<canvas>` (com texto e recorte) e gravado como
  WebM (ou MP4, se o navegador suportar).
- Fila sequencial (1 por vez), progresso real, cancelar, tentar de novo,
  pausar/retomar. Jobs "renderizando" quando a aba fecha voltam a
  "pendente" na próxima abertura.
- Planejamento de lote idêntico ao Windows (`planBatch` determinístico por
  seed, distribuição sequencial/aleatória, repetições, corte por
  intervalo/cena/manual).

### Por que o wasm é single-thread

O GitHub Pages **não envia** os cabeçalhos `Cross-Origin-Opener-Policy` /
`Cross-Origin-Embedder-Policy` (COOP/COEP) necessários ao
`SharedArrayBuffer` do núcleo multithread do FFmpeg.wasm. Por isso o build
usa o núcleo **single-thread** (`@ffmpeg/core`), que é mais lento que o
desktop. Em desenvolvimento local o `vite.config.ts` envia esses cabeçalhos,
mas isso não muda o comportamento no Pages.

## OCR e legendas

O app enviado tem OCR com tesseract.js pt-BR. Na web, o OCR por tesseract.js
exigiria baixar o modelo de idioma em runtime (dependência de rede), o que
contraria o objetivo de app 100% estático e offline. Por isso a versão web
**não inclui tesseract.js** e a legenda funciona assim (implementado de
verdade):

- **Importar TXT** (uma frase por linha) ou **SRT** (com tempos) na tela
  Automação → painel "Legenda detectada (OCR)".
- **Revisar** cada frase (editar/remover) e **confirmar** — as frases são
  distribuídas entre os vídeos do lote e aplicadas sobre os vídeos.
- Também dá para digitar a legenda direto no Editor ou nos campos de texto
  da Automação.

## Limitações da versão web vs. desktop

| Recurso | Windows (desktop) | Web (esta versão) |
|---|---|---|
| Renderização | FFmpeg nativo, multithread, NVENC/QSV | FFmpeg.wasm single-thread (mais lento) ou Canvas |
| Detecção de cena | FFmpeg (`select=gt(scene)`) | Não disponível — corte por intervalo/manual |
| OCR automático | tesseract.js pt-BR | TXT/SRT importado ou legenda digitada |
| Pasta de saída | Pasta no disco | Downloads do navegador |
| Tamanho de vídeos | Limitado pelo disco | Limitado pelo IndexedDB do navegador |
| Formatos de entrada | Qualquer um que o FFmpeg leia | O que o navegador decodifica (MP4/WebM/MOV) |
| Marca-d'água | Opcional | Opcional (na renderização wasm, via imagem importada) |
| Detecção de duplicadas | SHA-256 do arquivo | SHA-256 via `crypto.subtle` |

## Identidade

- Nome exclusivamente **MASTER**.
- Identidade **PRATA E BRANCO** (sem dourado, sem gorila). Logo oficial em
  `public/brand/logo-master-original.png` (a mesma enviada pelo João,
  md5 `3a5cbb53eb5fc780f1d9141e67eefa79`, sem alteração).
- Fundo `#080808`, prata `#C0C0C0`, `#A8A9AD`, `#F2F2F4`, `#7d7e82`.

## Desenvolvimento

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # build de produção (tsc + vite) → dist/
npm run preview  # serve o dist/ localmente
```

## Histórico

Ver `PROGRESS-iOS.md` (história completa, incluindo o app nativo cancelado),
`CHANGELOG-iOS.md` e `TEST-RESULTS-iOS.md` (testes reais feitos aqui).
