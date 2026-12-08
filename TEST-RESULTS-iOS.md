# TEST-RESULTS-iOS — Testes da versão WEB do MASTER

Data: 2026-12-08. Ambiente: VM Linux, Node v24.22.1, npm 10.9.4.

## Testes REAIS feitos aqui

### 1. Build de produção — PASSOU

```bash
cd ~/workspace/master-ios-app
npm install        # 103 pacotes instalados em 41 s, sem erros
npm run build      # tsc -p tsconfig.json && vite build — PASSOU
```

Saída do build (vite v6.4.6, 6,12 s):

- `dist/index.html` — 0,71 kB
- `dist/assets/index-*.js` — 335,18 kB (app)
- `dist/assets/ffmpeg-core-*.wasm` — 32.232,42 kB (núcleo FFmpeg.wasm
  single-thread, empacotado localmente — sem CDN em runtime)
- `dist/assets/ffmpeg-core-*.js` — 111,80 kB
- `dist/assets/index-*.css` — 17,38 kB
- `dist/brand/` — logos prata; `dist/fonts/DejaVuSans-Bold.ttf` (fonte do
  drawtext)

Dois erros de TypeScript apareceram na primeira tentativa e foram
corrigidos: cast `saved as unknown as BatchConfig` em Automacao.tsx e
falta de `src/vite-env.d.ts` (`/// <reference types="vite/client" />`)
para os imports `@ffmpeg/core?url` / `@ffmpeg/core/wasm?url`.

### 2. `dist/index.html` existe e os assets são relativos — PASSOU

`dist/index.html` referencia `./assets/index-*.js` e
`./assets/index-*.css` (relativos, `base: './'`). Favicon e logo usam
`brand/logo-256.png` (relativo).

### 3. Servido localmente + curl — PASSOU

`python3 -m http.server 8734` dentro de `dist/`:

| Recurso | HTTP |
|---|---|
| `/` (index.html) | 200 (711 B, contém "MASTER") |
| `/assets/index-*.js` | 200 |
| `/assets/index-*.css` | 200 |
| `/brand/logo-master-original.png` | 200, md5 `3a5cbb53eb5fc780f1d9141e67eefa79` (igual ao original) |
| `/assets/ffmpeg-core-*.wasm` | 200 |
| `/fonts/DejaVuSans-Bold.ttf` | 200 |

### 4. Simulação de subpasta do GitHub Pages — PASSOU

Cópia de `dist/` para `/tmp/pages-test/cloudIA`, servida na porta 8735:

- `http://localhost:8735/cloudIA/` → 200
- `http://localhost:8735/cloudIA/assets/index-*.js` → 200
- `src="./assets/index-*.js"` relativo confirmado no HTML servido.

### 5. Identidade — PASSOU

- `public/brand/logo-master-original.png` md5
  `3a5cbb53eb5fc780f1d9141e67eefa79` — idêntico ao arquivo do app extraído.
- Nenhum arquivo da pasta `assets/brand/anterior/` (gorila dourado) foi
  copiado para o projeto web.
- CSS com prata `#C0C0C0` / `#A8A9AD` / `#F2F2F4` / `#7d7e82`, fundo
  `#080808`; classes `.gold-*` mantidas por compatibilidade mas remapeadas
  para prata.

### 6. Arquivo nativo arquivado, não apagado — PASSOU

`_arquivo-ios-nativo/` intacta (`MASTER-swift/`, `MASTER.xcodeproj/`).
Nenhum arquivo Swift/Xcode novo foi criado.

## O que NÃO foi testado (sem inventar resultados)

- **iPhone real / Chrome no iPhone**: não há iPhone nesta VM. A interface
  tem layout responsivo (menu lateral vira seletor no mobile), mas o
  comportamento real no iOS (IndexedDB, FFmpeg.wasm, MediaRecorder,
  Web Share API, seletor de arquivos/pastas) só pode ser validado no
  aparelho.
- **GitHub Pages real** (https://kalijpx.github.io/cloudIA/): o push ainda
  não foi feito; o workflow `.github/workflows/pages.yml` nunca rodou.
- **Renderização de vídeo de ponta a ponta no navegador**: o motor
  (FFmpeg.wasm + fallback Canvas) foi implementado e o build compila, mas
  nenhuma renderização real foi executada aqui (não há navegador com
  interface nesta VM para o teste). Validar no Chrome após publicar.
- **OCR com tesseract.js**: não incluído por decisão documentada (ver
  README); o fluxo TXT/SRT foi implementado mas não testado com arquivos
  reais no navegador.
- **Importação de pasta no iPhone**: `webkitdirectory` funciona no Chrome
  desktop; no Chrome do iPhone o comportamento do seletor de arquivos pode
  diferir.
