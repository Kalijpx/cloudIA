const http = require("http");
const fs = require("fs");
const path = require("path");

loadEnvFile();

const PORT = process.env.PORT || 3000;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/chat") {
      await handleChat(req, res);
      return;
    }

    if (req.method === "GET") {
      serveFile(req, res);
      return;
    }

    sendJson(res, 405, { error: "Metodo nao permitido." });
  } catch (error) {
    console.error(error);
    sendJson(res, 500, { error: "Erro interno no servidor." });
  }
});

server.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});

async function handleChat(req, res) {
  if (!GEMINI_API_KEY) {
    sendJson(res, 500, {
      error: "Defina GEMINI_API_KEY no arquivo .env antes de usar o chat.",
    });
    return;
  }

  const body = await readJsonBody(req);
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!message) {
    sendJson(res, 400, { error: "Mensagem vazia." });
    return;
  }

  const geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GEMINI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: "Voce e um assistente util. Responda em portugues do Brasil. Nao assuma historico salvo entre sessoes.",
          },
        ],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: message,
            },
          ],
        },
      ],
    }),
  });

  const data = await geminiResponse.json();

  if (!geminiResponse.ok) {
    const errorMessage = data?.error?.message || "Falha ao consultar a API do Gemini.";
    sendJson(res, geminiResponse.status, { error: errorMessage });
    return;
  }

  const reply =
    data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text)
      .filter(Boolean)
      .join("\n")
      .trim() || "A resposta veio vazia.";

  sendJson(res, 200, {
    reply,
  });
}

function serveFile(req, res) {
  const requestedPath = req.url === "/" ? "/index.html" : req.url;
  const normalizedPath = path.normalize(path.join(ROOT_DIR, requestedPath));

  if (!normalizedPath.startsWith(ROOT_DIR)) {
    sendJson(res, 403, { error: "Acesso negado." });
    return;
  }

  fs.readFile(normalizedPath, (error, fileContent) => {
    if (error) {
      if (requestedPath === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }

      sendJson(res, 404, { error: "Arquivo nao encontrado." });
      return;
    }

    const ext = path.extname(normalizedPath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    });
    res.end(fileContent);
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let rawBody = "";

    req.on("data", (chunk) => {
      rawBody += chunk;

      if (rawBody.length > 1000000) {
        reject(new Error("Payload muito grande."));
        req.destroy();
      }
    });

    req.on("end", () => {
      try {
        resolve(rawBody ? JSON.parse(rawBody) : {});
      } catch {
        reject(new Error("JSON invalido."));
      }
    });

    req.on("error", reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
  });

  res.end(JSON.stringify(payload));
}

function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");

  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}
