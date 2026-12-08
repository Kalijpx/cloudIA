# PROGRESS-iOS — História do MASTER para iPhone / Web

Registro cronológico de tudo o que aconteceu com este projeto, para que
ninguém precise redescobrir o caminho.

## 2026-12-07 — Pedido original (Windows)

João Pedro pediu a construção do **MASTER**, app Windows de automação
audiovisual (produção em massa de cortes verticais Reels/TikTok), 100%
local/offline, sem APIs pagas, sem hospedagem, sem assinatura, interface em
pt-BR, com FFmpeg real, editor com timeline, fila de renderização e
exportação MP4/MOV/WebM em 9:16, 16:9, 1:1 e 4:5. Nome exclusivamente
MASTER. Logo fornecida por João, sem redesenho, sem marca-d'água automática
nos vídeos exportados.

## 2026-12-08 — Entrega do MASTER Windows

O MASTER Windows (Electron + React 18 + TypeScript + Vite + Tailwind) foi
desenvolvido e o pacote `MASTER-Portatil.zip` (315 MB) foi enviado ao Google
Drive do João. O zip dividido (`.z01`–`.z03`) falhou na extração no Windows;
a solução final foi o zip único no Drive. Até 2026-12-08 não havia
confirmação de que João baixou, extraiu e abriu o app.

## 2026-12-08 — Correção de identidade: PRATA, não dourado

O app real enviado pelo João (MASTER v1.0.0, extraído de `app.asar` em
`~/workspace/master-ios/extracted/app-asar/`) mostrou que a identidade atual
é **PRATA E BRANCO**: mascote homem de terno risca-de-giz, fedora
branco/prata, charuto, laptop com "M" prateado, "MASTER" em prata metálica
(`assets/brand/logo-master-original.png`, md5
`3a5cbb53eb5fc780f1d9141e67eefa79`). A logo dourada do gorila é a identidade
**anterior** (`assets/brand/anterior/`) e não deve ser usada. Acento prata
`#C0C0C0`, fundo `#080808`.

## 2026-12-08 — Pedido de iOS e app nativo (iniciado e CANCELADO)

João pediu para transformar o `.exe` em app iOS usando o GitHub dele. Foi
iniciado um app nativo **SwiftUI/Xcode** em `~/workspace/master-ios-app/`.
Essa rota foi **CANCELADA**: app nativo não é publicável sem conta Apple
Developer paga, sem Mac/Xcode na VM Linux e sem App Store — e o João pediu
explicitamente para **não** publicar nada na App Store, e sim um link para
abrir no Chrome.

O trabalho nativo foi **arquivado** em
`~/workspace/master-ios-app/_arquivo-ios-nativo/` (pastas `MASTER-swift/` e
`MASTER.xcodeproj/`). **Não apagar essa pasta, não retomar o app nativo,
não criar arquivos Swift/Xcode novos.**

## 2026-12-08 — Mudança de rota: versão WEB (Chrome, GitHub Pages)

Decisão: o MASTER vira uma **aplicação web 100% estática** (Vite + React 18
+ TypeScript + Tailwind), hospedada no **GitHub Pages**, para abrir no
Chrome — inclusive no iPhone. Sem App Store, sem instalação, sem servidor,
sem Electron, sem Node no cliente, sem API paga.

Fontes do desenvolvimento web:

- **MASTER Windows** em `~/workspace/master/`: 9 páginas React
  (`src/renderer/pages/`), tipos (`electron/types.ts`), motor FFmpeg
  (`electron/engine/ffmpeg.ts` — `aspectSize`, `planBatch` determinístico
  por seed, cortes, textos, músicas, zoom, transições).
- **App real enviado pelo João**, extraído em
  `~/workspace/master-ios/extracted/app-asar/` (MASTER v1.0.0): páginas
  About, Editor, Exports, History, Library, Queue, Settings e index; fluxo
  importar → ganchos/minerados → "Legenda detectada (OCR)" revisar/confirmar
  → combinar → "Status do lote" → "GERAR LOTE" → revisar vídeos gerados →
  "Detectar corte" / "Ajustar corte" / "Gerar selecionado". OCR com
  tesseract.js pt-BR (`ocrLang "por"`, `ocr-cache`). **Quando há diferença
  com o Windows, o app extraído prevalece.**

O que foi construído nesta pasta (`~/workspace/master-ios-app/`):

- Projeto Vite + React 18 + TypeScript + Tailwind, `base: './'` (funciona em
  subpasta do GitHub Pages).
- As 9 páginas reaproveitadas do Windows e adaptadas para a web.
- Camada web própria em `src/web/`: `bridge.ts` (mesma assinatura de
  métodos do `window.master.*`, sobre IndexedDB + localStorage),
  `db.ts` (IndexedDB), `engine.ts` (probe via `<video>`, miniatura via
  `<canvas>`, `planBatch` idêntico ao Windows, renderização FFmpeg.wasm
  single-thread + fallback real Canvas + MediaRecorder), `subtitles.ts`
  (importar TXT/SRT e distribuir frases).
- Painel "Legenda detectada (OCR)" com revisar/confirmar (Automação) e
  "Status do lote" + botão **GERAR LOTE**.
- OCR: sem tesseract.js em runtime (exigiria baixar o modelo em rede);
  legenda por TXT/SRT importado ou digitada — implementado de verdade.
- Logos prata copiadas sem alteração para `public/brand/` (md5 conferido).
- Workflow GitHub Actions `.github/workflows/pages.yml` (Node 20, `npm ci`,
  `npm run build`, `upload-pages-artifact` + `deploy-pages`).
- Build testado nesta VM Linux: `npm run build` passou; `dist/` servido
  localmente e verificado com `curl` (ver `TEST-RESULTS-iOS.md`).

## 2026-12-08 — GitHub informado: Kalijpx / cloudIA

João informou o GitHub: usuário **Kalijpx**, repositório
**https://github.com/Kalijpx/cloudIA** — e disse "Apaga esse e coloca aí",
ou seja: **limpar o conteúdo atual do repo cloudIA e colocar o MASTER Web
lá** (snapshot, substituindo o conteúdo atual, que é um app HTML de Q&A de
IA). Link público esperado: **https://kalijpx.github.io/cloudIA/** via
GitHub Pages.

Em 2026-12-08 o GitHub foi **conectado como Kalijpx** e o acesso ao
repositório foi **verificado** (registro em `MEMORY.md`). O push ainda não
foi feito por este agente: a tarefa original determinava não fazer push, e
a atualização posterior condicionava o push à conexão + seleção do
repositório cloudIA. **Falta: confirmar com o João (ou com o agente pai) e
executar o push de substituição do conteúdo do cloudIA pelo MASTER Web,
preservando `.github/workflows/pages.yml`, e depois ativar Pages em
Settings → Pages → GitHub Actions.**
